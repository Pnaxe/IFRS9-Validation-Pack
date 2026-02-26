"""
Data Quality Service
"""
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Optional
from decimal import Decimal
from app.schemas.data_quality import DataQualityScorecard, DataQualityCheckDetail
from app.models.validation_models import ValidationRun, DataQualityScore, ValidationException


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

    def _get_run(
        self,
        run_date: date,
        run_key: int,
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

    def _get_scores_for_run(
        self,
        run_date: date,
        run_key: int,
    ) -> List[DataQualityScore]:
        """
        Helper to fetch all DataQualityScore rows for the selected run.
        """
        run = self._get_run(run_date, run_key)
        if not run:
            return []
        return (
            self.db.query(DataQualityScore)
            .filter(DataQualityScore.run_id == run.run_id)
            .all()
        )

    def get_scorecard(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[DataQualityScorecard]:
        """
        Get data quality scorecard by portfolio from data_quality_scores.
        """
        scores = self._get_scores_for_run(current_period_date, current_run_key)
        if not scores:
            return []

        rows: List[DataQualityScorecard] = []
        for s in scores:
            score = _to_decimal(s.overall_score)
            # Map numeric score to simple status text
            if score >= Decimal("95"):
                status = "✅ Pass"
            elif score >= Decimal("85"):
                status = "⚠️ Review"
            else:
                status = "❌ Attention"

            rows.append(
                DataQualityScorecard(
                    portfolio=s.portfolio_name,
                    overall_score=score,
                    missing_eir=int(s.missing_eir or 0),
                    missing_ead=int(s.missing_ead or 0),
                    negative_ead=int(s.negative_ead or 0),
                    missing_maturity=int(s.missing_maturity or 0),
                    duplicates=int(s.duplicates or 0),
                    iis_inconsistency=int(s.iis_inconsistency or 0),
                    status=status,
                )
            )

        return rows

    def _sum_field(self, scores: List[DataQualityScore], attr: str) -> int:
        return int(sum(getattr(s, attr) or 0 for s in scores))

    def _trend_label(self, current: int, prior: int) -> str:
        if current < prior:
            return "⬇️ Improving"
        if current > prior:
            return "⬆️ Worsening"
        return "➡️ Stable"

    def get_quality_checks(
        self,
        current_period_date: date,
        prior_period_date: date,
        current_run_key: int,
        prior_run_key: int,
    ) -> List[DataQualityCheckDetail]:
        """
        Get detailed data quality checks with trends derived from data_quality_scores.
        """
        current_scores = self._get_scores_for_run(
            current_period_date, current_run_key
        )
        prior_scores = self._get_scores_for_run(prior_period_date, prior_run_key)

        # If we have no data for either run, return empty list
        if not current_scores and not prior_scores:
            return []

        checks: List[DataQualityCheckDetail] = []

        # Missing EIR
        cur_missing_eir = self._sum_field(current_scores, "missing_eir")
        prev_missing_eir = self._sum_field(prior_scores, "missing_eir")
        checks.append(
            DataQualityCheckDetail(
                check_id="DQ001",
                check_name="Missing EIR",
                sql_logic="WHERE n_effective_interest_rate IS NULL",
                severity="High",
                current_period=cur_missing_eir,
                prior_period=prev_missing_eir,
                trend=self._trend_label(cur_missing_eir, prev_missing_eir),
            )
        )

        # Missing EAD
        cur_missing_ead = self._sum_field(current_scores, "missing_ead")
        prev_missing_ead = self._sum_field(prior_scores, "missing_ead")
        checks.append(
            DataQualityCheckDetail(
                check_id="DQ002",
                check_name="Missing EAD",
                sql_logic="WHERE n_exposure_at_default_ncy IS NULL",
                severity="High",
                current_period=cur_missing_ead,
                prior_period=prev_missing_ead,
                trend=self._trend_label(cur_missing_ead, prev_missing_ead),
            )
        )

        # Negative EAD
        cur_negative_ead = self._sum_field(current_scores, "negative_ead")
        prev_negative_ead = self._sum_field(prior_scores, "negative_ead")
        checks.append(
            DataQualityCheckDetail(
                check_id="DQ003",
                check_name="Negative EAD",
                sql_logic="WHERE n_exposure_at_default_ncy < 0",
                severity="Critical",
                current_period=cur_negative_ead,
                prior_period=prev_negative_ead,
                trend=self._trend_label(cur_negative_ead, prev_negative_ead),
            )
        )

        # Missing maturity
        cur_missing_maturity = self._sum_field(current_scores, "missing_maturity")
        prev_missing_maturity = self._sum_field(prior_scores, "missing_maturity")
        checks.append(
            DataQualityCheckDetail(
                check_id="DQ004",
                check_name="Missing Maturity Date",
                sql_logic="WHERE d_maturity_date IS NULL",
                severity="Medium",
                current_period=cur_missing_maturity,
                prior_period=prev_missing_maturity,
                trend=self._trend_label(cur_missing_maturity, prev_missing_maturity),
            )
        )

        # Duplicates
        cur_duplicates = self._sum_field(current_scores, "duplicates")
        prev_duplicates = self._sum_field(prior_scores, "duplicates")
        checks.append(
            DataQualityCheckDetail(
                check_id="DQ005",
                check_name="Duplicate Accounts",
                sql_logic="GROUP BY account_number HAVING COUNT(*) > 1",
                severity="Medium",
                current_period=cur_duplicates,
                prior_period=prev_duplicates,
                trend=self._trend_label(cur_duplicates, prev_duplicates),
            )
        )

        # IIS inconsistencies
        cur_iis = self._sum_field(current_scores, "iis_inconsistency")
        prev_iis = self._sum_field(prior_scores, "iis_inconsistency")
        checks.append(
            DataQualityCheckDetail(
                check_id="DQ006",
                check_name="IIS Alignment Issues",
                sql_logic="JOIN interest_income_system ON account_number ...",
                severity="High",
                current_period=cur_iis,
                prior_period=prev_iis,
                trend=self._trend_label(cur_iis, prev_iis),
            )
        )

        return checks

    def get_exceptions_for_check(
        self,
        check_id: str,
        current_period_date: date,
        current_run_key: int,
    ) -> List[dict]:
        """
        Get account-level exceptions for a specific check.

        This uses ValidationException with exception_type matching the check_id
        (e.g. 'DQ001', 'DQ002', ...), if such records exist.
        """
        run = self._get_run(current_period_date, current_run_key)
        if not run:
            return []

        exceptions = (
            self.db.query(ValidationException)
            .filter(
                ValidationException.run_id == run.run_id,
                ValidationException.exception_type == check_id,
            )
            .all()
        )

        results: List[dict] = []
        for ex in exceptions:
            results.append(
                {
                    "account_number": ex.account_number,
                    "portfolio": ex.portfolio_name,
                    "exception_value": _to_decimal(ex.exception_value),
                    "exception_description": ex.exception_description,
                    "severity": ex.exception_severity.value
                    if ex.exception_severity
                    else None,
                    "status": ex.status.value if ex.status else None,
                }
            )

        return results
