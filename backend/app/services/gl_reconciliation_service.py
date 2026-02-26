"""
GL Reconciliation Service
"""
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Optional
from decimal import Decimal
from app.schemas.gl_reconciliation import (
    ECLReconciliation,
    IISAlignment,
    WriteOffMovement,
)
from app.models.validation_models import ValidationRun, GLReconciliation


def _to_decimal(val) -> Decimal:
    if val is None:
        return Decimal("0")
    if isinstance(val, Decimal):
        return val
    try:
        return Decimal(str(val))
    except Exception:
        return Decimal("0")


class GLReconciliationService:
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

    def _get_gl_rows(
        self,
        run_date: date,
        run_key: int,
    ) -> List[GLReconciliation]:
        """
        Fetch GLReconciliation rows for the resolved run.
        """
        run = self._get_run(run_date, run_key)
        if not run:
            return []
        return (
            self.db.query(GLReconciliation)
            .filter(GLReconciliation.run_id == run.run_id)
            .all()
        )

    def get_ecl_reconciliation(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[ECLReconciliation]:
        """
        Get ECL vs GL reconciliation from gl_reconciliation.
        """
        rows = self._get_gl_rows(current_period_date, current_run_key)
        if not rows:
            return []

        reconciliations: List[ECLReconciliation] = []
        for r in rows:
            model_ecl = _to_decimal(r.model_ecl)
            gl_ecl = _to_decimal(r.gl_ecl)
            variance = _to_decimal(r.variance)
            variance_pct = _to_decimal(r.variance_pct)

            # Map ValidationStatus to simple icon if present
            status = r.reconciliation_status.value if r.reconciliation_status else ""
            if variance_pct == 0:
                status_icon = "✅"
            elif abs(variance_pct) <= Decimal("1"):
                status_icon = "⚠️"
            else:
                status_icon = "❌"

            reconciliations.append(
                ECLReconciliation(
                    portfolio=r.portfolio_name,
                    model_ecl_lifetime=model_ecl,
                    gl_ecl_posted=gl_ecl,
                    variance=variance,
                    variance_pct=variance_pct,
                    status=status_icon,
                    notes=r.notes,
                )
            )

        return reconciliations

    def get_iis_alignment(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[IISAlignment]:
        """
        Get Interest in Suspense alignment.

        NOTE: There is no dedicated IIS table yet in the schema, so this
        endpoint currently returns an empty list and can be wired to a
        future source when available.
        """
        return []

    def get_writeoff_movement(
        self,
        current_period_date: date,
        prior_period_date: date,
        current_run_key: int,
        prior_run_key: int,
    ) -> List[WriteOffMovement]:
        """
        Get write-off movement check.

        NOTE: Write-off specific data is not present in the current models.
        This endpoint returns an empty list until a dedicated write-off
        tracking table is added.
        """
        return []
