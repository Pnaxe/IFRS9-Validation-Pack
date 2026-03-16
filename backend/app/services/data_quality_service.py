"""
Data Quality Service
"""
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Dict, Optional, Any
from decimal import Decimal
from sqlalchemy import text
from app.schemas.data_quality import DataQualityScorecard, DataQualityCheckDetail
from app.models.validation_models import FCTReportingLine


def _to_decimal(val) -> Decimal:
    if val is None:
        return Decimal("0")
    if isinstance(val, Decimal):
        return val
    try:
        return Decimal(str(val))
    except Exception:
        return Decimal("0")


class DataQualityService:
    def __init__(self, db: Session):
        self.db = db

        # Explicit exclusions (requested)
        self._exclude_staging_tables = {"stg_pd_term_structure_dtl"}

    def _safe_ident(self, value: str) -> str:
        import re
        if not re.match(r"^[A-Za-z0-9_]+$", value or ""):
            raise ValueError(f"Unsafe identifier: {value}")
        return value

    def _rows(self, run_date: date, run_key: int) -> List[FCTReportingLine]:
        return (
            self.db.query(FCTReportingLine)
            .filter(
                FCTReportingLine.fic_mis_date == run_date,
                FCTReportingLine.n_run_key == run_key,
            )
            .all()
        )

    def _portfolio(self, row: FCTReportingLine) -> str:
        return row.n_prod_segment or row.n_prod_name or "Unspecified"

    def _check_counts(self, rows: List[FCTReportingLine]) -> dict:
        account_counts = {}
        for r in rows:
            key = r.n_account_number or ""
            account_counts[key] = account_counts.get(key, 0) + 1
        duplicate_accounts = {k for k, v in account_counts.items() if k and v > 1}
        duplicates_rows = sum(1 for r in rows if (r.n_account_number or "") in duplicate_accounts)

        return {
            "missing_eir": sum(1 for r in rows if r.n_effective_interest_rate is None),
            "missing_ead": sum(
                1
                for r in rows
                if (r.n_exposure_at_default_ncy is None and r.n_exposure_at_default_rcy is None)
            ),
            "negative_ead": sum(
                1
                for r in rows
                if _to_decimal(r.n_exposure_at_default_ncy or r.n_exposure_at_default_rcy) < 0
            ),
            "missing_maturity": sum(1 for r in rows if r.d_maturity_date is None),
            "duplicates": duplicates_rows,
            "iis_inconsistency": 0,
        }

    def _status(self, score: Decimal) -> str:
        if score >= Decimal("95"):
            return "Pass"
        if score >= Decimal("85"):
            return "Review"
        return "Attention"

    def get_scorecard(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[DataQualityScorecard]:
        rows = self._rows(current_period_date, current_run_key)
        if not rows:
            return []

        grouped = {}
        for r in rows:
            p = self._portfolio(r)
            grouped.setdefault(p, []).append(r)

        scorecard: List[DataQualityScorecard] = []
        for portfolio, p_rows in sorted(grouped.items(), key=lambda x: x[0]):
            counts = self._check_counts(p_rows)
            total = len(p_rows)
            issue_total = (
                counts["missing_eir"]
                + counts["missing_ead"]
                + counts["negative_ead"]
                + counts["missing_maturity"]
                + counts["duplicates"]
                + counts["iis_inconsistency"]
            )
            quality = Decimal("100")
            if total > 0:
                quality = max(
                    Decimal("0"),
                    Decimal("100") - (Decimal(issue_total) / Decimal(total) * Decimal("100")),
                )

            scorecard.append(
                DataQualityScorecard(
                    portfolio=portfolio,
                    overall_score=quality.quantize(Decimal("0.01")),
                    missing_eir=counts["missing_eir"],
                    missing_ead=counts["missing_ead"],
                    negative_ead=counts["negative_ead"],
                    missing_maturity=counts["missing_maturity"],
                    duplicates=counts["duplicates"],
                    iis_inconsistency=counts["iis_inconsistency"],
                    status=self._status(quality),
                )
            )

        return scorecard

    def _trend_label(self, current: int, prior: int) -> str:
        if current < prior:
            return "Improving"
        if current > prior:
            return "Worsening"
        return "Stable"

    def get_quality_checks(
        self,
        current_period_date: date,
        prior_period_date: date,
        current_run_key: int,
        prior_run_key: int,
    ) -> List[DataQualityCheckDetail]:
        current_rows = self._rows(current_period_date, current_run_key)
        prior_rows = self._rows(prior_period_date, prior_run_key)
        if not current_rows and not prior_rows:
            return []

        cur = self._check_counts(current_rows)
        prv = self._check_counts(prior_rows)

        return [
            DataQualityCheckDetail(
                check_id="DQ001",
                check_name="Missing EIR",
                sql_logic="WHERE n_effective_interest_rate IS NULL",
                severity="High",
                current_period=cur["missing_eir"],
                prior_period=prv["missing_eir"],
                trend=self._trend_label(cur["missing_eir"], prv["missing_eir"]),
            ),
            DataQualityCheckDetail(
                check_id="DQ002",
                check_name="Missing EAD",
                sql_logic="WHERE n_exposure_at_default_ncy IS NULL AND n_exposure_at_default_rcy IS NULL",
                severity="High",
                current_period=cur["missing_ead"],
                prior_period=prv["missing_ead"],
                trend=self._trend_label(cur["missing_ead"], prv["missing_ead"]),
            ),
            DataQualityCheckDetail(
                check_id="DQ003",
                check_name="Negative EAD",
                sql_logic="WHERE COALESCE(n_exposure_at_default_ncy, n_exposure_at_default_rcy) < 0",
                severity="Critical",
                current_period=cur["negative_ead"],
                prior_period=prv["negative_ead"],
                trend=self._trend_label(cur["negative_ead"], prv["negative_ead"]),
            ),
            DataQualityCheckDetail(
                check_id="DQ004",
                check_name="Missing Maturity Date",
                sql_logic="WHERE d_maturity_date IS NULL",
                severity="Medium",
                current_period=cur["missing_maturity"],
                prior_period=prv["missing_maturity"],
                trend=self._trend_label(cur["missing_maturity"], prv["missing_maturity"]),
            ),
            DataQualityCheckDetail(
                check_id="DQ005",
                check_name="Duplicate Accounts",
                sql_logic="GROUP BY n_account_number HAVING COUNT(*) > 1",
                severity="Medium",
                current_period=cur["duplicates"],
                prior_period=prv["duplicates"],
                trend=self._trend_label(cur["duplicates"], prv["duplicates"]),
            ),
            DataQualityCheckDetail(
                check_id="DQ006",
                check_name="IIS Alignment Issues",
                sql_logic="No IIS source table configured",
                severity="High",
                current_period=cur["iis_inconsistency"],
                prior_period=prv["iis_inconsistency"],
                trend=self._trend_label(cur["iis_inconsistency"], prv["iis_inconsistency"]),
            ),
        ]

    def get_exceptions_for_check(
        self,
        check_id: str,
        current_period_date: date,
        current_run_key: int,
    ) -> List[dict]:
        rows = self._rows(current_period_date, current_run_key)
        if not rows:
            return []

        account_counts = {}
        for r in rows:
            key = r.n_account_number or ""
            account_counts[key] = account_counts.get(key, 0) + 1
        duplicate_accounts = {k for k, v in account_counts.items() if k and v > 1}

        results: List[dict] = []
        for r in rows:
            ead = _to_decimal(r.n_exposure_at_default_ncy or r.n_exposure_at_default_rcy)
            include = False
            description = ""
            value = Decimal("0")
            severity = "Medium"

            if check_id == "DQ001" and r.n_effective_interest_rate is None:
                include = True
                description = "Missing effective interest rate"
                severity = "High"
            elif check_id == "DQ002" and (r.n_exposure_at_default_ncy is None and r.n_exposure_at_default_rcy is None):
                include = True
                description = "Missing EAD"
                severity = "High"
            elif check_id == "DQ003" and ead < 0:
                include = True
                description = "Negative EAD"
                value = ead
                severity = "Critical"
            elif check_id == "DQ004" and r.d_maturity_date is None:
                include = True
                description = "Missing maturity date"
            elif check_id == "DQ005" and (r.n_account_number or "") in duplicate_accounts:
                include = True
                description = "Duplicate account in selected run/date"
            elif check_id == "DQ006":
                include = False

            if include:
                results.append(
                    {
                        "account_number": r.n_account_number,
                        "portfolio": self._portfolio(r),
                        "exception_value": value,
                        "exception_description": description,
                        "severity": severity,
                        "status": "Open",
                    }
                )
            if len(results) >= 1000:
                break

        return results

    def run_source_rules(self, fic_mis_date: date, limit_per_rule: int = 200) -> List[Dict[str, Any]]:
        """
        Run source-table (stg_*) business rule checks for a given FIC MIS date.
        This uses information_schema to find relevant staging tables and columns,
        then returns row-level breaches (capped per rule per table).
        """
        db_name = self.db.execute(text("SELECT DATABASE()")).scalar()
        if not db_name:
            return []

        # Identify staging tables and their columns.
        cols = self.db.execute(
            text(
                """
                SELECT table_name, column_name
                FROM information_schema.columns
                WHERE table_schema = :db
                  AND table_name LIKE 'stg_%'
                ORDER BY table_name, ordinal_position
                """
            ),
            {"db": db_name},
        ).fetchall()

        table_cols: Dict[str, List[str]] = {}
        for t, c in cols:
            table_cols.setdefault(t, []).append(c)

        def pick(col_list: List[str], candidates: List[str]) -> Optional[str]:
            low_map = {c.lower(): c for c in col_list}
            for cand in candidates:
                if cand.lower() in low_map:
                    return low_map[cand.lower()]
            return None

        def has_all(col_list: List[str], required: List[str]) -> bool:
            low = {c.lower() for c in col_list}
            return all(r.lower() in low for r in required)

        # Candidate column names (case-insensitive).
        c_start = ["d_start_date", "start_date", "dstartdate"]
        c_last = ["d_last_payment_date", "last_payment_date", "dlastpaymentdate"]
        c_mat = ["d_maturity_date", "maturity_date", "dmaturitydate"]
        c_next = ["d_next_payment_date", "next_payment_date", "dnextpaymentdate"]
        c_fic = ["fic_mis_date", "mis_date", "as_of_date", "date"]
        c_acct = ["n_account_number", "account_number", "acct_no", "account_no", "n_account_no"]
        c_curr_pay = ["n_curr_payment_recd", "curr_payment_recd", "n_curr_payment_received"]
        c_eop = ["n_eop_bal", "eop_bal", "n_eop_balance"]
        c_rep = ["v_repayment_type", "repayment_type"]
        c_int_freq = ["n_interest_freq", "interest_freq"]
        c_int_unit = ["v_interest_freq_unit", "interest_freq_unit"]

        issues: List[Dict[str, Any]] = []

        def emit_rows(
            table_name: str,
            rule_id: str,
            rule_name: str,
            severity: str,
            message: str,
            where_sql: str,
            cols_map: Dict[str, Optional[str]],
            params: Dict[str, Any],
        ):
            safe_tbl = self._safe_ident(table_name)
            select_cols = []
            # Always include a handful of columns if present.
            for out_key in [
                "account_number",
                "d_start_date",
                "d_last_payment_date",
                "d_maturity_date",
                "d_next_payment_date",
                "fic_mis_date",
                "n_curr_payment_recd",
                "n_eop_bal",
                "v_repayment_type",
                "n_interest_freq",
                "v_interest_freq_unit",
            ]:
                col = cols_map.get(out_key)
                if col:
                    safe_col = self._safe_ident(col)
                    select_cols.append(f"`{safe_col}` AS {out_key}")
                else:
                    select_cols.append(f"NULL AS {out_key}")

            sql = text(
                f"""
                SELECT {", ".join(select_cols)}
                FROM `{safe_tbl}`
                WHERE {where_sql}
                LIMIT :limit
                """
            )
            q_params = dict(params)
            q_params["limit"] = int(limit_per_rule)
            rows = self.db.execute(sql, q_params).mappings().all()
            for r in rows:
                issues.append(
                    {
                        "table_name": table_name,
                        "rule_id": rule_id,
                        "rule_name": rule_name,
                        "severity": severity,
                        "message": message,
                        **{k: (str(v) if k.endswith("_date") or k == "fic_mis_date" else v) for k, v in dict(r).items()},
                    }
                )

        for tbl, col_list in table_cols.items():
            if tbl in self._exclude_staging_tables:
                continue
            start_col = pick(col_list, c_start)
            last_col = pick(col_list, c_last)
            mat_col = pick(col_list, c_mat)
            next_col = pick(col_list, c_next)
            fic_col = pick(col_list, c_fic)
            acct_col = pick(col_list, c_acct)
            curr_col = pick(col_list, c_curr_pay)
            eop_col = pick(col_list, c_eop)
            rep_col = pick(col_list, c_rep)
            int_freq_col = pick(col_list, c_int_freq)
            int_unit_col = pick(col_list, c_int_unit)

            # Only process tables that have a usable FIC MIS date column for filtering.
            if not fic_col:
                continue

            cols_map = {
                "account_number": acct_col,
                "d_start_date": start_col,
                "d_last_payment_date": last_col,
                "d_maturity_date": mat_col,
                "d_next_payment_date": next_col,
                "fic_mis_date": fic_col,
                "n_curr_payment_recd": curr_col,
                "n_eop_bal": eop_col,
                "v_repayment_type": rep_col,
                "n_interest_freq": int_freq_col,
                "v_interest_freq_unit": int_unit_col,
            }

            safe_fic = self._safe_ident(fic_col)
            base_params = {"fic_mis_date": fic_mis_date}
            # Normalize staging date column to DATE to handle DATETIME / string values.
            base_filter = f"DATE(`{safe_fic}`) = :fic_mis_date"

            # Date ordering rules require all the relevant date columns.
            if start_col and last_col and mat_col and next_col:
                s = self._safe_ident(start_col)
                l = self._safe_ident(last_col)
                m = self._safe_ident(mat_col)
                n = self._safe_ident(next_col)

                # Rule 1
                emit_rows(
                    tbl,
                    "SR001",
                    "Start date ordering",
                    "High",
                    "D_START_DATE should be <= D_LAST_PAYMENT_DATE and <= all other dates.",
                    f"{base_filter} AND `{s}` IS NOT NULL AND `{l}` IS NOT NULL AND `{m}` IS NOT NULL AND `{n}` IS NOT NULL"
                    f" AND NOT (`{s}` <= `{l}` AND `{s}` < `{m}` AND `{s}` < `{n}` AND `{s}` <= `{safe_fic}`)",
                    cols_map,
                    base_params,
                )

                # Rule 2
                emit_rows(
                    tbl,
                    "SR002",
                    "Last payment date ordering",
                    "High",
                    "D_LAST_PAYMENT_DATE must be >= D_START_DATE and < D_MATURITY_DATE, D_NEXT_PAYMENT_DATE, and FIC_MIS_DATE.",
                    f"{base_filter} AND `{s}` IS NOT NULL AND `{l}` IS NOT NULL AND `{m}` IS NOT NULL AND `{n}` IS NOT NULL"
                    f" AND NOT (`{l}` >= `{s}` AND `{l}` < `{m}` AND `{l}` < `{n}` AND `{l}` < `{safe_fic}`)",
                    cols_map,
                    base_params,
                )

                # Rule 3
                emit_rows(
                    tbl,
                    "SR003",
                    "Maturity date maximum",
                    "Medium",
                    "D_MATURITY_DATE should be the latest date (>= D_NEXT_PAYMENT_DATE) and > the other dates.",
                    f"{base_filter} AND `{s}` IS NOT NULL AND `{l}` IS NOT NULL AND `{m}` IS NOT NULL AND `{n}` IS NOT NULL"
                    f" AND NOT (`{m}` >= `{n}` AND `{m}` > `{s}` AND `{m}` > `{l}` AND `{m}` >= `{safe_fic}`)",
                    cols_map,
                    base_params,
                )

                # Rule 4
                emit_rows(
                    tbl,
                    "SR004",
                    "Next payment date ordering",
                    "Medium",
                    "D_NEXT_PAYMENT_DATE should be <= D_MATURITY_DATE and > the other dates.",
                    f"{base_filter} AND `{s}` IS NOT NULL AND `{l}` IS NOT NULL AND `{m}` IS NOT NULL AND `{n}` IS NOT NULL"
                    f" AND NOT (`{n}` <= `{m}` AND `{n}` > `{s}` AND `{n}` > `{l}` AND `{n}` > `{safe_fic}`)",
                    cols_map,
                    base_params,
                )

                # Rule 5 (FIC_MIS_DATE positioning)
                emit_rows(
                    tbl,
                    "SR005",
                    "FIC MIS date positioning",
                    "Low",
                    "FIC_MIS_DATE should be > D_START_DATE and D_LAST_PAYMENT_DATE, and < D_MATURITY_DATE and D_NEXT_PAYMENT_DATE.",
                    f"{base_filter} AND `{s}` IS NOT NULL AND `{l}` IS NOT NULL AND `{m}` IS NOT NULL AND `{n}` IS NOT NULL"
                    f" AND NOT (`{safe_fic}` > `{s}` AND `{safe_fic}` > `{l}` AND `{safe_fic}` < `{m}` AND `{safe_fic}` < `{n}`)",
                    cols_map,
                    base_params,
                )

            # Numeric rules about maturity vs next payment.
            if mat_col and next_col and curr_col and eop_col:
                m = self._safe_ident(mat_col)
                n = self._safe_ident(next_col)
                cp = self._safe_ident(curr_col)
                eb = self._safe_ident(eop_col)

                emit_rows(
                    tbl,
                    "SR006",
                    "Payment received vs EOP balance (equal dates)",
                    "High",
                    "If D_MATURITY_DATE = D_NEXT_PAYMENT_DATE then N_CURR_PAYMENT_RECD >= N_EOP_BAL.",
                    f"{base_filter} AND `{m}` IS NOT NULL AND `{n}` IS NOT NULL AND `{cp}` IS NOT NULL AND `{eb}` IS NOT NULL"
                    f" AND `{m}` = `{n}` AND NOT (`{cp}` >= `{eb}`)",
                    cols_map,
                    base_params,
                )

                emit_rows(
                    tbl,
                    "SR007",
                    "Payment received vs EOP balance (maturity after next)",
                    "High",
                    "If D_MATURITY_DATE > D_NEXT_PAYMENT_DATE then N_CURR_PAYMENT_RECD < N_EOP_BAL.",
                    f"{base_filter} AND `{m}` IS NOT NULL AND `{n}` IS NOT NULL AND `{cp}` IS NOT NULL AND `{eb}` IS NOT NULL"
                    f" AND `{m}` > `{n}` AND NOT (`{cp}` < `{eb}`)",
                    cols_map,
                    base_params,
                )

            # Repayment type bullet logic.
            if rep_col and mat_col and last_col and int_freq_col and int_unit_col:
                rcol = self._safe_ident(rep_col)
                m = self._safe_ident(mat_col)
                l = self._safe_ident(last_col)
                ifq = self._safe_ident(int_freq_col)
                iun = self._safe_ident(int_unit_col)

                # Heuristic: treat "non-amortizing" / "bullet" as bullet repayment.
                bullet_pred = (
                    f"(LOWER(COALESCE(`{rcol}`, '')) LIKE '%non%' AND LOWER(COALESCE(`{rcol}`, '')) LIKE '%amort%')"
                    f" OR LOWER(COALESCE(`{rcol}`, '')) LIKE '%bullet%'"
                )

                emit_rows(
                    tbl,
                    "SR008",
                    "Bullet repayment interest frequency",
                    "Medium",
                    "If V_REPAYMENT_TYPE is Non-Amortizing (bullet), then N_INTEREST_FREQ = D_MATURITY_DATE - D_LAST_PAYMENT_DATE (days) and V_INTEREST_FREQ_UNIT = 'D'.",
                    f"{base_filter} AND `{m}` IS NOT NULL AND `{l}` IS NOT NULL AND `{ifq}` IS NOT NULL AND `{iun}` IS NOT NULL"
                    f" AND ({bullet_pred})"
                    f" AND NOT (CAST(`{ifq}` AS SIGNED) = DATEDIFF(`{m}`, `{l}`) AND UPPER(COALESCE(`{iun}`, '')) = 'D')",
                    cols_map,
                    base_params,
                )

        return issues

    def get_available_source_dates(self, limit: int = 200) -> List[str]:
        """
        Return distinct available FIC MIS dates found across staging source tables (stg_*).
        This is used by the frontend to only allow selecting dates that exist in the DB.
        """
        db_name = self.db.execute(text("SELECT DATABASE()")).scalar()
        if not db_name:
            return []

        cols = self.db.execute(
            text(
                """
                SELECT table_name, column_name
                FROM information_schema.columns
                WHERE table_schema = :db
                  AND table_name LIKE 'stg_%'
                ORDER BY table_name, ordinal_position
                """
            ),
            {"db": db_name},
        ).fetchall()

        table_cols: Dict[str, List[str]] = {}
        for t, c in cols:
            table_cols.setdefault(t, []).append(c)

        def pick(col_list: List[str], candidates: List[str]) -> Optional[str]:
            low_map = {c.lower(): c for c in col_list}
            for cand in candidates:
                if cand.lower() in low_map:
                    return low_map[cand.lower()]
            return None

        # Prefer canonical date column names first.
        candidates = ["fic_mis_date", "mis_date", "as_of_date", "date"]

        selects: List[str] = []
        for tbl, col_list in table_cols.items():
            if tbl in self._exclude_staging_tables:
                continue
            date_col = pick(col_list, candidates)
            if not date_col:
                continue
            safe_tbl = self._safe_ident(tbl)
            safe_col = self._safe_ident(date_col)
            # Normalize to DATE to avoid duplicate times and to align with filter semantics.
            selects.append(f"SELECT DISTINCT DATE(`{safe_col}`) AS d FROM `{safe_tbl}` WHERE `{safe_col}` IS NOT NULL")

        if not selects:
            return []

        sql = text(
            f"""
            SELECT d
            FROM (
              {" UNION ".join(selects)}
            ) x
            ORDER BY d DESC
            LIMIT :limit
            """
        )
        rows = self.db.execute(sql, {"limit": int(limit)}).fetchall()
        # Rows are tuples (date,) and date may be a date/datetime depending on driver.
        out: List[str] = []
        for (d,) in rows:
            if d is None:
                continue
            if hasattr(d, "isoformat"):
                out.append(d.isoformat()[:10])
            else:
                out.append(str(d)[:10])
        return out

    def get_source_rules_report(self, fic_mis_date: date, limit_per_rule: int = 200, top_n: int = 20) -> Dict[str, Any]:
        """
        Return a report for a given fic_mis_date that includes:
        - total rows across staging tables for the date
        - per-table row counts + a breakdown by a best-effort "product" column (if present)
        - row-level rule issues (breaches)
        """
        db_name = self.db.execute(text("SELECT DATABASE()")).scalar()
        if not db_name:
            return {"fic_mis_date": str(fic_mis_date), "total_rows": 0, "table_summaries": [], "issues": []}

        cols = self.db.execute(
            text(
                """
                SELECT table_name, column_name
                FROM information_schema.columns
                WHERE table_schema = :db
                  AND table_name LIKE 'stg_%'
                ORDER BY table_name, ordinal_position
                """
            ),
            {"db": db_name},
        ).fetchall()

        table_cols: Dict[str, List[str]] = {}
        for t, c in cols:
            table_cols.setdefault(t, []).append(c)

        def pick(col_list: List[str], candidates: List[str]) -> Optional[str]:
            low_map = {c.lower(): c for c in col_list}
            for cand in candidates:
                if cand.lower() in low_map:
                    return low_map[cand.lower()]
            return None

        fic_candidates = ["fic_mis_date", "mis_date", "as_of_date", "date"]
        product_candidates = [
            "product_code",
            "prod_code",
            "v_prod_code",
            "n_prod_code",
            "product",
            "product_type",
            "v_product_type",
            "portfolio",
            "portfolio_code",
            "portfolio_name",
            "n_prod_segment",
            "n_prod_name",
            "n_product",
            "v_product",
            "v_prod_segment",
        ]

        table_summaries: List[Dict[str, Any]] = []
        total_rows = 0
        for tbl, col_list in table_cols.items():
            if tbl in self._exclude_staging_tables:
                continue
            fic_col = pick(col_list, fic_candidates)
            if not fic_col:
                continue

            safe_tbl = self._safe_ident(tbl)
            safe_fic = self._safe_ident(fic_col)
            base_filter = f"DATE(`{safe_fic}`) = :fic_mis_date"
            params = {"fic_mis_date": fic_mis_date, "top_n": int(top_n)}

            row_count = self.db.execute(
                text(f"SELECT COUNT(*) FROM `{safe_tbl}` WHERE {base_filter}"),
                params,
            ).scalar() or 0

            if int(row_count) == 0:
                continue

            total_rows += int(row_count)

            prod_col = pick(col_list, product_candidates)
            by_product: List[Dict[str, Any]] = []
            if prod_col:
                safe_prod = self._safe_ident(prod_col)
                rows = self.db.execute(
                    text(
                        f"""
                        SELECT COALESCE(CAST(`{safe_prod}` AS CHAR), 'NULL') AS k, COUNT(*) AS c
                        FROM `{safe_tbl}`
                        WHERE {base_filter}
                        GROUP BY COALESCE(CAST(`{safe_prod}` AS CHAR), 'NULL')
                        ORDER BY c DESC
                        LIMIT :top_n
                        """
                    ),
                    params,
                ).fetchall()
                by_product = [{"key": str(r[0]), "row_count": int(r[1])} for r in rows]

            table_summaries.append(
                {
                    "table_name": tbl,
                    "fic_mis_date": str(fic_mis_date),
                    "row_count": int(row_count),
                    "product_column": prod_col,
                    "by_product": by_product,
                }
            )

        # Product code breakdown should be its own table.
        # Use stg_loan_contracts.V_PROD_CODE if available (most relevant for contract-level checks).
        product_code_table = None
        product_code_column = None
        product_codes: List[Dict[str, Any]] = []
        if "stg_loan_contracts" in table_cols and "stg_loan_contracts" not in self._exclude_staging_tables:
            col_list = table_cols["stg_loan_contracts"]
            fic_col = pick(col_list, fic_candidates)
            prod_col = pick(col_list, ["v_prod_code", "product_code", "prod_code"])
            if fic_col and prod_col:
                safe_tbl = self._safe_ident("stg_loan_contracts")
                safe_fic = self._safe_ident(fic_col)
                safe_prod = self._safe_ident(prod_col)
                base_filter = f"DATE(`{safe_fic}`) = :fic_mis_date"
                rows = self.db.execute(
                    text(
                        f"""
                        SELECT COALESCE(CAST(`{safe_prod}` AS CHAR), 'NULL') AS k, COUNT(*) AS c
                        FROM `{safe_tbl}`
                        WHERE {base_filter}
                        GROUP BY COALESCE(CAST(`{safe_prod}` AS CHAR), 'NULL')
                        ORDER BY c DESC
                        LIMIT :top_n
                        """
                    ),
                    {"fic_mis_date": fic_mis_date, "top_n": int(top_n)},
                ).fetchall()
                product_code_table = "stg_loan_contracts"
                product_code_column = prod_col
                product_codes = [{"key": str(r[0]), "row_count": int(r[1])} for r in rows]

        # Reuse the existing rule engine for issues.
        issues = self.run_source_rules(fic_mis_date=fic_mis_date, limit_per_rule=limit_per_rule)

        return {
            "fic_mis_date": str(fic_mis_date),
            "total_rows": int(total_rows),
            "table_summaries": sorted(table_summaries, key=lambda x: x["row_count"], reverse=True),
            "product_code_table": product_code_table,
            "product_code_column": product_code_column,
            "product_codes": product_codes,
            "issues": issues,
        }
