"""
Parameter Validation Service
"""
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Optional
from decimal import Decimal
from app.schemas.parameter_validation import (
    PDValidationSummary,
    LGDValidationSummary,
    EADValidationSummary,
    PDSegmentHeatmap,
)
from app.models.validation_models import ValidationRun, ParameterValidation
from app.models.validation_models import ValidationStatus


def _to_decimal(val) -> Decimal:
    if val is None:
        return Decimal("0")
    if isinstance(val, Decimal):
        return val
    try:
        return Decimal(str(val))
    except Exception:
        return Decimal("0")


class ParameterValidationService:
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

    def _get_parameter_rows(
        self,
        run_date: date,
        run_key: int,
        parameter_type: str,
    ) -> List[ParameterValidation]:
        """
        Fetch ParameterValidation rows for a given run and parameter_type
        ('PD', 'LGD', 'EAD').
        """
        run = self._get_run(run_date, run_key)
        if not run:
            return []
        return (
            self.db.query(ParameterValidation)
            .filter(
                ParameterValidation.run_id == run.run_id,
                ParameterValidation.parameter_type == parameter_type,
            )
            .all()
        )

    def _status_from_validation(
        self,
        status: Optional[ValidationStatus],
    ) -> str:
        """
        Map ValidationStatus enum to a simple icon label.
        """
        if not status:
            return "⚪"
        if status == ValidationStatus.PASS:
            return "✅"
        if status == ValidationStatus.WARNING:
            return "⚠️"
        if status == ValidationStatus.FAIL:
            return "❌"
        return status.value

    def get_pd_validation_summary(
        self,
        current_period_date: date,
        prior_period_date: Optional[date],
        current_run_key: int,
        prior_run_key: Optional[int],
    ) -> List[PDValidationSummary]:
        """
        Get PD validation summary by portfolio from parameter_validation
        where parameter_type = 'PD'.
        """
        rows = self._get_parameter_rows(current_period_date, current_run_key, "PD")
        if not rows:
            return []

        summaries: List[PDValidationSummary] = []
        for r in rows:
            current_val = _to_decimal(r.current_avg_value)
            prior_val = _to_decimal(r.prior_avg_value)
            change_pct = _to_decimal(r.change_pct)
            observed = _to_decimal(r.observed_value)

            if observed != 0:
                pd_vs_observed = current_val / observed
            else:
                pd_vs_observed = Decimal("0")

            summaries.append(
                PDValidationSummary(
                    portfolio=r.portfolio_name,
                    current_avg_pd_12m=current_val,
                    prior_avg_pd_12m=prior_val,
                    change_pct=change_pct,
                    observed_default_rate=observed,
                    pd_vs_observed=pd_vs_observed,
                    status=self._status_from_validation(r.validation_status),
                )
            )

        return summaries

    def get_pd_heatmap(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[PDSegmentHeatmap]:
        """
        Get PD by segment heatmap.

        NOTE: There is no dedicated model for the segment breakdown yet,
        so this still returns a minimal placeholder. When a segment-level
        table is added, this should aggregate from there.
        """
        # For now keep the existing placeholder behaviour so the API continues to work.
        return []

    def get_lgd_validation_summary(
        self,
        current_period_date: date,
        prior_period_date: Optional[date],
        current_run_key: int,
        prior_run_key: Optional[int],
    ) -> List[LGDValidationSummary]:
        """
        Get LGD validation summary by portfolio from parameter_validation
        where parameter_type = 'LGD'.
        """
        rows = self._get_parameter_rows(current_period_date, current_run_key, "LGD")
        if not rows:
            return []

        summaries: List[LGDValidationSummary] = []
        for r in rows:
            current_val = _to_decimal(r.current_avg_value)
            prior_val = _to_decimal(r.prior_avg_value)
            change_pct = _to_decimal(r.change_pct)
            observed = _to_decimal(r.observed_value)

            # Simple recovery trend indicator based on change
            if change_pct > Decimal("5"):
                trend = "⬆️ Higher LGD"
            elif change_pct < Decimal("-5"):
                trend = "⬇️ Improving recoveries"
            else:
                trend = "➡️ Stable"

            summaries.append(
                LGDValidationSummary(
                    portfolio=r.portfolio_name,
                    current_avg_lgd=current_val,
                    prior_avg_lgd=prior_val,
                    change_pct=change_pct,
                    recovery_trend=trend,
                    lgd_vs_collateral_coverage=observed,
                    status=self._status_from_validation(r.validation_status),
                )
            )

        return summaries

    def get_ead_validation_summary(
        self,
        current_period_date: date,
        prior_period_date: Optional[date],
        current_run_key: int,
        prior_run_key: Optional[int],
    ) -> List[EADValidationSummary]:
        """
        Get EAD validation summary by portfolio from parameter_validation
        where parameter_type = 'EAD'.
        """
        rows = self._get_parameter_rows(current_period_date, current_run_key, "EAD")
        if not rows:
            return []

        summaries: List[EADValidationSummary] = []
        for r in rows:
            current_val = _to_decimal(r.current_avg_value)
            prior_val = _to_decimal(r.prior_avg_value)
            change_pct = _to_decimal(r.change_pct)

            # Simple CCF stability label
            if abs(change_pct) <= Decimal("5"):
                ccf_stability = "Stable"
            elif change_pct > 0:
                ccf_stability = "Higher CCFs"
            else:
                ccf_stability = "Lower CCFs"

            summaries.append(
                EADValidationSummary(
                    portfolio=r.portfolio_name,
                    avg_limit_utilisation=current_val,
                    prior_utilisation=prior_val,
                    change_pct=change_pct,
                    ccf_stability=ccf_stability,
                    status=self._status_from_validation(r.validation_status),
                )
            )

        return summaries
