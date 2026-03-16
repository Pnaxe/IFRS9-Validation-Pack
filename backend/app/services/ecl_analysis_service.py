"""
ECL Analysis Service
"""
from datetime import date
from decimal import Decimal
from typing import Dict, List, Optional, Tuple
import json
from urllib import request, error
from sqlalchemy.orm import Session
from app.models.validation_models import FCTReportingLine, DimRun
from app.config import settings


def _d(v) -> Decimal:
    if v is None:
        return Decimal("0")
    if isinstance(v, Decimal):
        return v
    try:
        return Decimal(str(v))
    except Exception:
        return Decimal("0")


def _stage(v, desc) -> int:
    if v is not None:
        try:
            return int(v)
        except Exception:
            pass
    if desc:
        s = str(desc).lower()
        if "stage 1" in s:
            return 1
        if "stage 2" in s:
            return 2
        if "stage 3" in s:
            return 3
    return 0


def _bucket_dpd(days: Optional[int]) -> str:
    d = int(days or 0)
    if d <= 0:
        return "Current"
    if d <= 30:
        return "1-30"
    if d <= 60:
        return "31-60"
    if d <= 90:
        return "61-90"
    return "91+"


class ECLAnalysisService:
    def __init__(self, db: Session):
        self.db = db

    def _rows(self, fic_mis_date: date, run_key: int) -> List[FCTReportingLine]:
        return (
            self.db.query(FCTReportingLine)
            .filter(
                FCTReportingLine.fic_mis_date == fic_mis_date,
                FCTReportingLine.n_run_key == run_key,
            )
            .all()
        )

    def _ead(self, r: FCTReportingLine) -> Decimal:
        return _d(r.n_exposure_at_default_ncy or r.n_exposure_at_default_rcy)

    def _eop(self, r: FCTReportingLine) -> Decimal:
        return _d(r.n_carrying_amount_ncy or r.n_carrying_amount_rcy)

    def _ecl12(self, r: FCTReportingLine) -> Decimal:
        return _d(r.n_12m_ecl_ncy or r.n_12m_ecl_rcy)

    def _ecl_life(self, r: FCTReportingLine) -> Decimal:
        return _d(r.n_lifetime_ecl_ncy or r.n_lifetime_ecl_rcy)

    def _group_breakdown(self, rows: List[FCTReportingLine], key_fn) -> List[Dict]:
        grouped: Dict[str, Dict[str, Decimal]] = {}
        for r in rows:
            k = key_fn(r)
            if k not in grouped:
                grouped[k] = {
                    "accounts": Decimal("0"),
                    "carrying_amount": Decimal("0"),
                    "ead": Decimal("0"),
                    "ecl_12m": Decimal("0"),
                    "ecl_lifetime": Decimal("0"),
                }
            b = grouped[k]
            b["accounts"] += Decimal("1")
            b["carrying_amount"] += self._eop(r)
            b["ead"] += self._ead(r)
            b["ecl_12m"] += self._ecl12(r)
            b["ecl_lifetime"] += self._ecl_life(r)

        out = []
        for name, v in sorted(grouped.items(), key=lambda x: x[1]["ecl_lifetime"], reverse=True):
            out.append(
                {
                    "name": name,
                    "accounts": int(v["accounts"]),
                    "carrying_amount": v["carrying_amount"],
                    "ead": v["ead"],
                    "ecl_12m": v["ecl_12m"],
                    "ecl_lifetime": v["ecl_lifetime"],
                }
            )
        return out

    def _top_exposures(self, rows: List[FCTReportingLine], limit: int = 20) -> List[Dict]:
        sorted_rows = sorted(rows, key=lambda r: self._ead(r), reverse=True)[:limit]
        out = []
        for r in sorted_rows:
            ead = self._ead(r)
            eop = self._eop(r)
            out.append(
                {
                    "account_number": r.n_account_number or "",
                    "customer_name": r.n_partner_name or "",
                    "currency": r.v_ccy_code if hasattr(r, "v_ccy_code") else None,
                    "stage": _stage(r.n_curr_ifrs_stage_skey, r.n_stage_descr),
                    "ead": ead,
                    "carrying_amount": eop,
                    "ecl_lifetime": self._ecl_life(r),
                    "variance_ead_vs_eop": ead - eop,
                }
            )
        return out

    def _ead_vs_eop(self, rows: List[FCTReportingLine]) -> Tuple[Dict, List[Dict]]:
        total_eop = Decimal("0")
        total_ead = Decimal("0")
        ead_higher = 0
        eop_higher = 0
        equal = 0
        ranked = []

        for r in rows:
            eop = self._eop(r)
            ead = self._ead(r)
            var = ead - eop
            total_eop += eop
            total_ead += ead
            if var > 0:
                ead_higher += 1
            elif var < 0:
                eop_higher += 1
            else:
                equal += 1
            ranked.append((abs(var), r, var))

        total_var = total_ead - total_eop
        pct = (total_var / total_eop * Decimal("100")) if total_eop else Decimal("0")

        top = []
        for _, r, var in sorted(ranked, key=lambda x: x[0], reverse=True)[:20]:
            top.append(
                {
                    "account_number": r.n_account_number or "",
                    "customer_name": r.n_partner_name or "",
                    "currency": r.v_ccy_code if hasattr(r, "v_ccy_code") else None,
                    "stage": _stage(r.n_curr_ifrs_stage_skey, r.n_stage_descr),
                    "ead": self._ead(r),
                    "carrying_amount": self._eop(r),
                    "ecl_lifetime": self._ecl_life(r),
                    "variance_ead_vs_eop": var,
                }
            )

        return (
            {
                "total_carrying_amount": total_eop,
                "total_ead": total_ead,
                "total_variance": total_var,
                "variance_pct": pct,
                "ead_higher_accounts": ead_higher,
                "eop_higher_accounts": eop_higher,
                "equal_accounts": equal,
            },
            top,
        )

    def _loss_allowance(
        self,
        start_rows: List[FCTReportingLine],
        end_rows: List[FCTReportingLine],
    ) -> Dict:
        start_map = {r.n_account_number: r for r in start_rows if r.n_account_number}
        end_map = {r.n_account_number: r for r in end_rows if r.n_account_number}

        opening = sum(self._ecl_life(r) for r in start_rows)
        closing = sum(self._ecl_life(r) for r in end_rows)

        new_assets = sum(self._ecl_life(r) for a, r in end_map.items() if a not in start_map)
        derec = -sum(self._ecl_life(r) for a, r in start_map.items() if a not in end_map)

        up = Decimal("0")
        down = Decimal("0")
        inc = Decimal("0")
        dec = Decimal("0")

        for a in set(start_map.keys()) & set(end_map.keys()):
            s = start_map[a]
            e = end_map[a]
            diff = self._ecl_life(e) - self._ecl_life(s)
            s_stage = _stage(s.n_curr_ifrs_stage_skey, s.n_stage_descr)
            e_stage = _stage(e.n_curr_ifrs_stage_skey, e.n_stage_descr)
            if e_stage > s_stage:
                up += diff
            elif e_stage < s_stage:
                down += diff
            else:
                if diff > 0:
                    inc += diff
                elif diff < 0:
                    dec += diff

        return {
            "opening_allowance": opening,
            "new_assets": new_assets,
            "stage_transfer_up": up,
            "stage_transfer_down": down,
            "derecognized_assets": derec,
            "ecl_increases": inc,
            "ecl_decreases": dec,
            "closing_allowance": closing,
        }

    def get_analysis(
        self,
        fic_mis_date: date,
        run_key: int,
        prior_fic_mis_date: Optional[date],
        prior_run_key: Optional[int],
    ) -> Dict:
        current_rows = self._rows(fic_mis_date, run_key)
        if not current_rows:
            return {
                "overall": {
                    "accounts": 0,
                    "carrying_amount": Decimal("0"),
                    "ead": Decimal("0"),
                    "ecl_12m": Decimal("0"),
                    "ecl_lifetime": Decimal("0"),
                },
                "by_currency": [],
                "by_stage": [],
                "by_segment": [],
                "by_portfolio": [],
                "by_delinquency": [],
                "top_exposures": [],
                "currency_exposure": [],
                "ead_vs_eop": {
                    "total_carrying_amount": Decimal("0"),
                    "total_ead": Decimal("0"),
                    "total_variance": Decimal("0"),
                    "variance_pct": Decimal("0"),
                    "ead_higher_accounts": 0,
                    "eop_higher_accounts": 0,
                    "equal_accounts": 0,
                },
                "ead_vs_eop_top": [],
                "loss_allowance": {
                    "opening_allowance": Decimal("0"),
                    "new_assets": Decimal("0"),
                    "stage_transfer_up": Decimal("0"),
                    "stage_transfer_down": Decimal("0"),
                    "derecognized_assets": Decimal("0"),
                    "ecl_increases": Decimal("0"),
                    "ecl_decreases": Decimal("0"),
                    "closing_allowance": Decimal("0"),
                },
            }

        overall = {
            "accounts": len(current_rows),
            "carrying_amount": sum(self._eop(r) for r in current_rows),
            "ead": sum(self._ead(r) for r in current_rows),
            "ecl_12m": sum(self._ecl12(r) for r in current_rows),
            "ecl_lifetime": sum(self._ecl_life(r) for r in current_rows),
        }

        by_currency = self._group_breakdown(current_rows, lambda r: getattr(r, "v_ccy_code", None) or "Unknown")
        by_stage = self._group_breakdown(current_rows, lambda r: f"Stage {_stage(r.n_curr_ifrs_stage_skey, r.n_stage_descr)}")
        by_segment = self._group_breakdown(current_rows, lambda r: r.n_prod_segment or "Unspecified")
        by_portfolio = self._group_breakdown(current_rows, lambda r: r.n_prod_name or "Unspecified")
        by_delinquency = self._group_breakdown(current_rows, lambda r: _bucket_dpd(r.n_delinquent_days))
        top_exposures = self._top_exposures(current_rows, limit=20)
        ead_vs_eop, ead_vs_eop_top = self._ead_vs_eop(current_rows)

        start_date = prior_fic_mis_date or fic_mis_date
        start_key = prior_run_key if prior_run_key is not None else run_key
        start_rows = self._rows(start_date, start_key)
        loss_allowance = self._loss_allowance(start_rows, current_rows)

        return {
            "overall": overall,
            "by_currency": by_currency,
            "by_stage": by_stage,
            "by_segment": by_segment,
            "by_portfolio": by_portfolio,
            "by_delinquency": by_delinquency,
            "top_exposures": top_exposures,
            "currency_exposure": by_currency,
            "ead_vs_eop": ead_vs_eop,
            "ead_vs_eop_top": ead_vs_eop_top,
            "loss_allowance": loss_allowance,
        }

    def _jsonable(self, value):
        if isinstance(value, Decimal):
            return str(value)
        if isinstance(value, dict):
            return {k: self._jsonable(v) for k, v in value.items()}
        if isinstance(value, list):
            return [self._jsonable(v) for v in value]
        return value

    def _build_local_ai_analysis(self, metrics: Dict, reason: str, user_message: Optional[str] = None) -> str:
        overall = metrics.get("overall", {})
        by_stage = metrics.get("by_stage", [])
        by_segment = metrics.get("by_segment", [])
        by_delinquency = metrics.get("by_delinquency", [])
        top_exposures = metrics.get("top_exposures", [])

        lines = [
            f"Executive Summary: Local fallback analysis used ({reason}).",
            f"- Accounts: {overall.get('accounts', 0)}",
            f"- Total EAD: {overall.get('ead', '0')}",
            f"- Total 12M ECL: {overall.get('ecl_12m', '0')}",
            f"- Total Lifetime ECL: {overall.get('ecl_lifetime', '0')}",
            "",
            "Current Stage Risk:",
        ]

        for row in by_stage[:3]:
            lines.append(
                f"- {row.get('name')}: EAD {row.get('ead')}, Lifetime ECL {row.get('ecl_lifetime')}, Accounts {row.get('accounts')}"
            )

        lines.append("")
        lines.append("Segment Concentration:")
        for row in by_segment[:3]:
            lines.append(
                f"- {row.get('name')}: EAD {row.get('ead')}, Lifetime ECL {row.get('ecl_lifetime')}"
            )

        lines.append("")
        lines.append("Delinquency Indicators:")
        for row in by_delinquency[:3]:
            lines.append(
                f"- {row.get('name')}: EAD {row.get('ead')}, Lifetime ECL {row.get('ecl_lifetime')}"
            )

        lines.append("")
        lines.append("Top Exposure Focus:")
        for row in top_exposures[:3]:
            lines.append(
                f"- {row.get('account_number')}: Stage {row.get('stage')}, EAD {row.get('ead')}, Lifetime ECL {row.get('ecl_lifetime')}"
            )

        lines.append("")
        lines.append("Recommended Actions:")
        lines.append("- Validate Stage 2/3 triggers for largest exposures.")
        lines.append("- Review high-ECL segments and define mitigation owners.")
        lines.append("- Track delinquency migration for early warning.")
        if user_message:
            lines.append("")
            lines.append(f"User question addressed: {user_message}")
        return "\n".join(lines)

    def get_ai_analysis(
        self,
        fic_mis_date: date,
        run_key: int,
        user_message: Optional[str] = None,
    ) -> Dict:
        metrics = self._jsonable(
            self.get_analysis(
                fic_mis_date=fic_mis_date,
                run_key=run_key,
                prior_fic_mis_date=None,
                prior_run_key=None,
            )
        )

        if not settings.ANTHROPIC_API_KEY:
            return {
                "fic_mis_date": str(fic_mis_date),
                "run_key": run_key,
                "model": "local-heuristic",
                "analysis": self._build_local_ai_analysis(metrics, "Claude key missing", user_message),
                "metrics": metrics,
            }

        system_prompt = (
            "You are a senior IFRS9 credit risk expert. "
            "Analyze ECL report metrics and provide concise management-ready insights. "
            "Focus on stage, segment, delinquency, concentration, and action plan."
        )

        task_prompt = (
            "Produce markdown with sections:\n"
            "1) Executive Summary\n"
            "2) Stage & Delinquency Insights\n"
            "3) Segment/Portfolio Concentration\n"
            "4) Key Accounts to Watch\n"
            "5) Recommended Actions\n\n"
            "Use the metrics below.\n"
            f"Metrics JSON:\n{json.dumps(metrics, indent=2)}\n"
        )
        if user_message:
            task_prompt += f"\nAlso answer this user question in context: {user_message}\n"

        body = json.dumps(
            {
                "model": settings.ANTHROPIC_MODEL,
                "max_tokens": 1200,
                "system": system_prompt,
                "messages": [{"role": "user", "content": task_prompt}],
            }
        ).encode("utf-8")

        req = request.Request(
            url=f"{settings.ANTHROPIC_BASE_URL.rstrip('/')}/v1/messages",
            data=body,
            method="POST",
            headers={
                "content-type": "application/json",
                "x-api-key": settings.ANTHROPIC_API_KEY,
                "anthropic-version": "2023-06-01",
            },
        )

        try:
            with request.urlopen(req, timeout=settings.ANTHROPIC_TIMEOUT_SECONDS) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
        except error.HTTPError as e:
            details = e.read().decode("utf-8", errors="ignore")
            return {
                "fic_mis_date": str(fic_mis_date),
                "run_key": run_key,
                "model": "local-heuristic",
                "analysis": self._build_local_ai_analysis(metrics, f"Claude API error {e.code}", user_message),
                "metrics": metrics,
                "fallback_reason": details,
            }
        except Exception as e:
            return {
                "fic_mis_date": str(fic_mis_date),
                "run_key": run_key,
                "model": "local-heuristic",
                "analysis": self._build_local_ai_analysis(metrics, f"Claude request failed: {e}", user_message),
                "metrics": metrics,
            }

        text_blocks = payload.get("content", [])
        analysis_text = "\n\n".join(
            b.get("text", "") for b in text_blocks if b.get("type") == "text"
        ).strip()
        if not analysis_text:
            return {
                "fic_mis_date": str(fic_mis_date),
                "run_key": run_key,
                "model": "local-heuristic",
                "analysis": self._build_local_ai_analysis(metrics, "Claude returned no text", user_message),
                "metrics": metrics,
            }

        return {
            "fic_mis_date": str(fic_mis_date),
            "run_key": run_key,
            "model": settings.ANTHROPIC_MODEL,
            "analysis": analysis_text,
            "metrics": metrics,
        }

    def list_dim_run_ecls(self, limit: int = 200) -> List[Dict]:
        """
        List recent dim_run entries with a simple ECL status, for use in the ECL Analysis UI.
        Status is based on whether we have any FCT rows for (date, run_key).
        """
        runs: List[DimRun] = (
            self.db.query(DimRun)
            .order_by(DimRun.date.desc(), DimRun.latest_run_skey.desc())
            .limit(limit)
            .all()
        )

        out: List[Dict] = []
        for r in runs:
            d = r.date
            k = int(r.latest_run_skey)
            has_data = (
                self.db.query(FCTReportingLine.id)
                .filter(
                    FCTReportingLine.fic_mis_date == d,
                    FCTReportingLine.n_run_key == k,
                )
                .first()
                is not None
            )
            status = "Snapshot available" if has_data else "No data in FCT"
            out.append(
                {
                    "date": d,
                    "run_key": k,
                    "status": status,
                    "has_data": has_data,
                }
            )

        return out
