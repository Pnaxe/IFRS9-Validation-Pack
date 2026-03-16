"""
Stage Migration Analysis Service
"""
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Dict, Tuple, Optional
from decimal import Decimal
from app.schemas.stage_migration import (
    StageMigrationSummary,
    StageMigrationByPortfolio,
    RedFlagException,
)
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


def _to_stage(value, desc) -> Optional[int]:
    if value is not None:
        try:
            return int(value)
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
    return None


class StageMigrationService:
    def __init__(self, db: Session):
        self.db = db

    def _rows(self, run_date: date, run_key: int) -> List[FCTReportingLine]:
        return (
            self.db.query(FCTReportingLine)
            .filter(
                FCTReportingLine.fic_mis_date == run_date,
                FCTReportingLine.n_run_key == run_key,
            )
            .all()
        )

    def _ead(self, r: FCTReportingLine) -> Decimal:
        return _to_decimal(r.n_exposure_at_default_ncy or r.n_exposure_at_default_rcy)

    def _ecl(self, r: FCTReportingLine) -> Decimal:
        return _to_decimal(r.n_lifetime_ecl_ncy or r.n_lifetime_ecl_rcy)

    def _portfolio(self, r: FCTReportingLine) -> str:
        return r.n_prod_segment or r.n_prod_name or "Unspecified"

    def get_migration_summary(
        self,
        current_period_date: date,
        prior_period_date: Optional[date],
        current_run_key: int,
        prior_run_key: Optional[int],
    ) -> List[StageMigrationSummary]:
        rows = self._rows(current_period_date, current_run_key)
        if not rows:
            return []

        total_ead = sum(self._ead(r) for r in rows)
        if total_ead <= 0:
            total_ead = Decimal("1")

        agg: Dict[Tuple[Optional[int], Optional[int]], Dict[str, Decimal]] = {}
        for r in rows:
            from_stage = _to_stage(r.n_prev_ifrs_stage_skey, None)
            to_stage = _to_stage(r.n_curr_ifrs_stage_skey, r.n_stage_descr)
            key = (from_stage, to_stage)
            if key not in agg:
                agg[key] = {"count": Decimal("0"), "ead": Decimal("0"), "ecl": Decimal("0")}
            agg[key]["count"] += Decimal("1")
            agg[key]["ead"] += self._ead(r)
            agg[key]["ecl"] += self._ecl(r)

        output: List[StageMigrationSummary] = []
        for (from_stage, to_stage), v in sorted(agg.items(), key=lambda x: ((x[0][0] or 0), (x[0][1] or 0))):
            pct = (v["ead"] / total_ead) * Decimal("100")
            red_flag = None
            if from_stage == 2 and to_stage == 3 and pct >= Decimal("10"):
                red_flag = "Large Stage 2 to Stage 3 migration"
            elif pct >= Decimal("25"):
                red_flag = "Large share of portfolio"
            output.append(
                StageMigrationSummary(
                    from_stage=from_stage,
                    to_stage=to_stage,
                    count=int(v["count"]),
                    exposure_ead=v["ead"],
                    ecl_impact=v["ecl"],
                    pct_of_portfolio=pct,
                    red_flag=red_flag,
                )
            )
        return output

    def get_migration_by_portfolio(
        self,
        current_period_date: date,
        prior_period_date: Optional[date],
        current_run_key: int,
        prior_run_key: Optional[int],
    ) -> List[StageMigrationByPortfolio]:
        rows = self._rows(current_period_date, current_run_key)
        if not rows:
            return []

        by_portfolio: Dict[str, Dict[str, Decimal]] = {}
        for r in rows:
            name = self._portfolio(r)
            if name not in by_portfolio:
                by_portfolio[name] = {
                    "1_2": Decimal("0"),
                    "2_3": Decimal("0"),
                    "3_2": Decimal("0"),
                    "2_1": Decimal("0"),
                    "ecl": Decimal("0"),
                }
            bucket = by_portfolio[name]
            from_s = _to_stage(r.n_prev_ifrs_stage_skey, None)
            to_s = _to_stage(r.n_curr_ifrs_stage_skey, r.n_stage_descr)
            if from_s == 1 and to_s == 2:
                bucket["1_2"] += Decimal("1")
            elif from_s == 2 and to_s == 3:
                bucket["2_3"] += Decimal("1")
            elif from_s == 3 and to_s == 2:
                bucket["3_2"] += Decimal("1")
            elif from_s == 2 and to_s == 1:
                bucket["2_1"] += Decimal("1")
            bucket["ecl"] += self._ecl(r)

        result: List[StageMigrationByPortfolio] = []
        for name, b in sorted(by_portfolio.items(), key=lambda x: x[0]):
            net = (b["1_2"] + b["2_3"]) - (b["3_2"] + b["2_1"])
            result.append(
                StageMigrationByPortfolio(
                    portfolio=name,
                    stage_1_to_2=int(b["1_2"]),
                    stage_2_to_3=int(b["2_3"]),
                    stage_3_to_2=int(b["3_2"]),
                    stage_2_to_1=int(b["2_1"]),
                    net_movement=int(net),
                    ecl_impact=b["ecl"],
                )
            )
        return result

    def get_red_flag_exceptions(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[RedFlagException]:
        rows = self._rows(current_period_date, current_run_key)
        if not rows:
            return []

        total_ead = sum(self._ead(r) for r in rows)
        if total_ead <= 0:
            total_ead = Decimal("1")

        flags: List[RedFlagException] = []
        s23 = [r for r in rows if _to_stage(r.n_prev_ifrs_stage_skey, None) == 2 and _to_stage(r.n_curr_ifrs_stage_skey, r.n_stage_descr) == 3]
        if s23:
            s23_ead = sum(self._ead(r) for r in s23)
            share = (s23_ead / total_ead) * Decimal("100")
            if share >= Decimal("10"):
                flags.append(
                    RedFlagException(
                        exception_type="Large Stage 2 to Stage 3 migration",
                        count=len(s23),
                        exposure=s23_ead,
                        description="Stage 2 to Stage 3 transitions exceed 10% of portfolio EAD.",
                        action_required="Review SICR and default trigger logic.",
                    )
                )

        s3_zero = [r for r in rows if _to_stage(r.n_curr_ifrs_stage_skey, r.n_stage_descr) == 3 and self._ead(r) == Decimal("0")]
        if s3_zero:
            flags.append(
                RedFlagException(
                    exception_type="Stage 3 with zero exposure",
                    count=len(s3_zero),
                    exposure=Decimal("0"),
                    description="Stage 3 records found with zero EAD.",
                    action_required="Review write-off and exposure capture logic.",
                )
            )
        return flags
