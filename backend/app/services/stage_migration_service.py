"""
Stage Migration Analysis Service
"""
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Optional, Dict, Tuple
from decimal import Decimal
from app.schemas.stage_migration import (
    StageMigrationSummary,
    StageMigrationByPortfolio,
    RedFlagException,
)
from app.models.validation_models import ValidationRun, StageMigrationResult


def _to_decimal(val) -> Decimal:
  """Safe Decimal conversion."""
  if val is None:
      return Decimal("0")
  if isinstance(val, Decimal):
      return val
  try:
      return Decimal(str(val))
  except Exception:
      return Decimal("0")


class StageMigrationService:
    def __init__(self, db: Session):
        self.db = db

    def _get_run(
        self, run_date: date, run_key: int
    ) -> Optional[ValidationRun]:
        """
        Find the validation run for the given date and run key.
        """
        return (
            self.db.query(ValidationRun)
            .filter(
                ValidationRun.run_date == run_date,
                ValidationRun.run_key == run_key,
            )
            .order_by(ValidationRun.created_date.desc())
            .first()
        )

    def _get_stage_results_for_run(
        self, current_period_date: date, current_run_key: int
    ) -> List[StageMigrationResult]:
        """
        Helper to fetch all StageMigrationResult rows for the selected run.
        """
        run = self._get_run(current_period_date, current_run_key)
        if not run:
            return []
        return (
            self.db.query(StageMigrationResult)
            .filter(StageMigrationResult.run_id == run.run_id)
            .all()
        )

    def get_migration_summary(
        self,
        current_period_date: date,
        prior_period_date: Optional[date],
        current_run_key: int,
        prior_run_key: Optional[int],
    ) -> List[StageMigrationSummary]:
        """
        Get stage migration summary aggregated from stage_migration_results.

        - Groups by (from_stage, to_stage)
        - Sums account_count, total_ead, and ecl_impact
        - pct_of_portfolio = exposure_ead / total_exposure * 100
        """
        results = self._get_stage_results_for_run(
            current_period_date, current_run_key
        )
        if not results:
            return []

        total_ead = sum(_to_decimal(r.total_ead) for r in results)
        if total_ead <= 0:
            total_ead = Decimal("1")

        aggregates: Dict[Tuple[Optional[int], Optional[int]], Dict[str, Decimal]] = {}
        for r in results:
            key = (r.from_stage, r.to_stage)
            if key not in aggregates:
                aggregates[key] = {
                    "count": Decimal("0"),
                    "exposure": Decimal("0"),
                    "ecl": Decimal("0"),
                }
            agg = aggregates[key]
            agg["count"] += Decimal(r.account_count or 0)
            agg["exposure"] += _to_decimal(r.total_ead)
            agg["ecl"] += _to_decimal(r.ecl_impact)

        summary: List[StageMigrationSummary] = []
        for (from_stage, to_stage), agg in sorted(
            aggregates.items(), key=lambda x: (x[0][0] or 0, x[0][1] or 0)
        ):
            exposure = agg["exposure"]
            pct = (exposure / total_ead * Decimal("100")) if total_ead else Decimal(
                "0"
            )

            red_flag: Optional[str] = None
            # Simple red flag: large 2→3 movement or high portfolio share
            if from_stage == 2 and to_stage == 3 and pct >= Decimal("10"):
                red_flag = "Large Stage 2→3 migration"
            elif pct >= Decimal("25"):
                red_flag = "Large share of portfolio"

            summary.append(
                StageMigrationSummary(
                    from_stage=from_stage,
                    to_stage=to_stage,
                    count=int(agg["count"]),
                    exposure_ead=exposure,
                    ecl_impact=agg["ecl"],
                    pct_of_portfolio=pct,
                    red_flag=red_flag,
                )
            )

        return summary

    def get_migration_by_portfolio(
        self,
        current_period_date: date,
        prior_period_date: Optional[date],
        current_run_key: int,
        prior_run_key: Optional[int],
    ) -> List[StageMigrationByPortfolio]:
        """
        Get stage migration by portfolio aggregated from stage_migration_results.

        For each portfolio:
        - stage_1_to_2: sum account_count where from_stage=1,to_stage=2
        - stage_2_to_3: sum where from_stage=2,to_stage=3
        - stage_3_to_2: sum where from_stage=3,to_stage=2
        - stage_2_to_1: sum where from_stage=2,to_stage=1
        - net_movement = (1→2 + 2→3) − (3→2 + 2→1)
        - ecl_impact = sum ecl_impact
        """
        results = self._get_stage_results_for_run(
            current_period_date, current_run_key
        )
        if not results:
            return []

        by_portfolio: Dict[str, Dict[str, Decimal]] = {}
        for r in results:
            name = r.portfolio_name or "Unspecified"
            if name not in by_portfolio:
                by_portfolio[name] = {
                    "1_2": Decimal("0"),
                    "2_3": Decimal("0"),
                    "3_2": Decimal("0"),
                    "2_1": Decimal("0"),
                    "ecl": Decimal("0"),
                }
            bucket = by_portfolio[name]
            from_s = r.from_stage
            to_s = r.to_stage
            count = Decimal(r.account_count or 0)

            if from_s == 1 and to_s == 2:
                bucket["1_2"] += count
            elif from_s == 2 and to_s == 3:
                bucket["2_3"] += count
            elif from_s == 3 and to_s == 2:
                bucket["3_2"] += count
            elif from_s == 2 and to_s == 1:
                bucket["2_1"] += count

            bucket["ecl"] += _to_decimal(r.ecl_impact)

        rows: List[StageMigrationByPortfolio] = []
        for name, b in sorted(by_portfolio.items(), key=lambda x: x[0]):
            net = (b["1_2"] + b["2_3"]) - (b["3_2"] + b["2_1"])
            rows.append(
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

        return rows

    def get_red_flag_exceptions(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[RedFlagException]:
        """
        Derive red flag exceptions from stage_migration_results for the run.

        Examples:
        - Large Stage 2→3 migration (>10% of portfolio EAD)
        - Stage 3 with zero EAD
        """
        results = self._get_stage_results_for_run(
            current_period_date, current_run_key
        )
        if not results:
            return []

        total_ead = sum(_to_decimal(r.total_ead) for r in results)
        if total_ead <= 0:
            total_ead = Decimal("1")

        flags: List[RedFlagException] = []

        # Large Stage 2→3 migration
        s23_exposure = sum(
            _to_decimal(r.total_ead)
            for r in results
            if r.from_stage == 2 and r.to_stage == 3
        )
        s23_count = sum(
            r.account_count or 0
            for r in results
            if r.from_stage == 2 and r.to_stage == 3
        )
        if s23_count > 0:
            share = s23_exposure / total_ead * Decimal("100")
            if share >= Decimal("10"):
                flags.append(
                    RedFlagException(
                        exception_type="Large Stage 2→3 migration",
                        count=int(s23_count),
                        exposure=s23_exposure,
                        description="Stage 2→3 transitions exceed 10% of portfolio EAD.",
                        action_required="Review SICR and default triggers for reasonableness.",
                    )
                )

        # Stage 3 with zero EAD
        s3_zero_count = sum(
            r.account_count or 0
            for r in results
            if r.from_stage == 3 and _to_decimal(r.total_ead) == Decimal("0")
        )
        if s3_zero_count > 0:
            flags.append(
                RedFlagException(
                    exception_type="Stage 3 with zero exposure",
                    count=int(s3_zero_count),
                    exposure=Decimal("0.00"),
                    description="Stage 3 records found with zero EAD.",
                    action_required="Review write-off and exposure capture logic.",
                )
            )

        return flags
