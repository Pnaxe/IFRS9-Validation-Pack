"""
Overlay Governance Service
"""
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Optional
from decimal import Decimal
from app.schemas.overlay_governance import (
    OverlaySummary,
    OverlayDetail,
    OverlayDirectionalConsistency,
)
from app.models.validation_models import Overlay, OverlayApplication, OverlayDirection, ApprovalStatus


def _to_decimal(val) -> Decimal:
    if val is None:
        return Decimal("0")
    if isinstance(val, Decimal):
        return val
    try:
        return Decimal(str(val))
    except Exception:
        return Decimal("0")


class OverlayGovernanceService:
    def __init__(self, db: Session):
        self.db = db

    def get_overlay_summary(
        self,
        current_period_date: date,
    ) -> List[OverlaySummary]:
        """
        Get overlay summary from ifrs9_overlays.

        Filters overlays that are effective as of current_period_date.
        """
        overlays = (
            self.db.query(Overlay)
            .filter(
                (Overlay.effective_from == None)  # noqa: E711
                | (Overlay.effective_from <= current_period_date),
                (Overlay.effective_to == None)  # noqa: E711
                | (Overlay.effective_to >= current_period_date),
            )
            .order_by(Overlay.overlay_id)
            .all()
        )

        summaries: List[OverlaySummary] = []
        for o in overlays:
            # Aggregate quantitative impact from applications for the date if needed
            total_amount = (
                self.db.query(OverlayApplication)
                .filter(
                    OverlayApplication.overlay_id == o.overlay_id,
                    OverlayApplication.fic_mis_date == current_period_date,
                )
                .with_entities(OverlayApplication.overlay_amount)
                .all()
            )
            ecl_impact = sum(_to_decimal(x[0]) for x in total_amount) if total_amount else Decimal("0")

            direction = (
                o.overlay_direction.value
                if isinstance(o.overlay_direction, OverlayDirection)
                else str(o.overlay_direction) if o.overlay_direction else ""
            )
            if direction == "Increase":
                direction_label = "Increase"
            elif direction == "Decrease":
                direction_label = "Decrease"
            else:
                direction_label = "N/A"

            if o.approval_status == ApprovalStatus.APPROVED:
                status_label = "✅ Approved"
            elif o.approval_status == ApprovalStatus.PENDING:
                status_label = "⏳ Pending"
            elif o.approval_status == ApprovalStatus.REJECTED:
                status_label = "❌ Rejected"
            else:
                status_label = "Unknown"

            summaries.append(
                OverlaySummary(
                    overlay_id=o.overlay_id,
                    overlay_name=o.overlay_name,
                    business_rationale=o.business_rationale or "",
                    portfolio_affected=o.portfolio_affected or "",
                    ecl_impact=ecl_impact,
                    direction=direction_label,
                    status=status_label,
                )
            )

        return summaries

    def get_overlay_detail(
        self,
        overlay_id: str,
        current_period_date: date,
    ) -> OverlayDetail:
        """
        Get overlay detail for a specific overlay.
        """
        overlay = self.db.query(Overlay).filter(Overlay.overlay_id == overlay_id).first()
        if not overlay:
            # Basic empty detail if overlay not found
            return OverlayDetail(
                overlay_id=overlay_id,
                quantitative_impact=Decimal("0"),
                accounts_affected=0,
                avg_ecl_increase_per_account=Decimal("0"),
                validation_check="No data",
                documentation_link=None,
            )

        apps = (
            self.db.query(OverlayApplication)
            .filter(
                OverlayApplication.overlay_id == overlay_id,
                OverlayApplication.fic_mis_date == current_period_date,
            )
            .all()
        )
        total_amount = sum(_to_decimal(a.overlay_amount) for a in apps)
        accounts_affected = len(apps)
        avg_increase = (
            total_amount / Decimal(accounts_affected) if accounts_affected > 0 else Decimal("0")
        )

        approval = overlay.approval_status
        if approval == ApprovalStatus.APPROVED:
            validation = "✅ Approved"
        elif approval == ApprovalStatus.PENDING:
            validation = "⏳ Pending"
        elif approval == ApprovalStatus.REJECTED:
            validation = "❌ Rejected"
        else:
            validation = "Not set"

        return OverlayDetail(
            overlay_id=overlay_id,
            quantitative_impact=total_amount,
            accounts_affected=accounts_affected,
            avg_ecl_increase_per_account=avg_increase,
            validation_check=validation,
            documentation_link=overlay.documentation_link,
        )

    def get_directional_consistency(
        self,
        current_period_date: date,
    ) -> List[OverlayDirectionalConsistency]:
        """
        Simple directional consistency check:
        - Expected direction is taken from overlay_direction
        - Actual direction is inferred from sign of overlay_amount for that period
        """
        overlays = self.db.query(Overlay).all()
        results: List[OverlayDirectionalConsistency] = []

        for o in overlays:
            expected = (
                o.overlay_direction.value
                if isinstance(o.overlay_direction, OverlayDirection)
                else str(o.overlay_direction) if o.overlay_direction else "N/A"
            )

            apps = (
                self.db.query(OverlayApplication)
                .filter(
                    OverlayApplication.overlay_id == o.overlay_id,
                    OverlayApplication.fic_mis_date == current_period_date,
                )
                .all()
            )
            total_amount = sum(_to_decimal(a.overlay_amount) for a in apps)

            if total_amount > 0:
                actual = "Increase"
            elif total_amount < 0:
                actual = "Decrease"
            else:
                actual = "Neutral"

            if expected in ("Increase", "Decrease") and expected == actual:
                consistency = "✅ Consistent"
                status = "✅ Pass"
            elif expected in ("Increase", "Decrease") and actual in ("Increase", "Decrease") and expected != actual:
                consistency = "❌ Opposite"
                status = "❌ Fail"
            else:
                consistency = "ℹ️ Neutral / Not set"
                status = "⚠️ Review"

            results.append(
                OverlayDirectionalConsistency(
                    overlay_id=o.overlay_id,
                    expected_direction=expected,
                    actual_direction=actual,
                    consistency=consistency,
                    status=status,
                )
            )

        return results

    def create_overlay(self, overlay_data: dict) -> dict:
        """
        Create a new overlay.

        NOTE: This is still a placeholder and does not persist data;
        it should be extended to insert Overlay + OverlayApplication
        records when write access requirements are defined.
        """
        return {"overlay_id": overlay_data.get("overlay_id", "OV_NEW"), "status": "created (not persisted)"}
