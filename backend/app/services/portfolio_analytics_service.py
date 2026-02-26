"""
Portfolio Analytics Service
"""
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Optional, Dict, Tuple
from decimal import Decimal
from app.schemas.portfolio_analytics import (
    TopECLDriver,
    HighRiskSector,
    WatchlistExposure,
    RestructuredBookImpact,
    ConcentrationRisk,
)
from app.models.validation_models import ValidationRun, PortfolioAnalytics


def _to_decimal(val) -> Decimal:
    if val is None:
        return Decimal("0")
    if isinstance(val, Decimal):
        return val
    try:
        return Decimal(str(val))
    except Exception:
        return Decimal("0")


class PortfolioAnalyticsService:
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

    def _get_portfolio_rows(
        self,
        run_date: date,
        run_key: int,
    ) -> List[PortfolioAnalytics]:
        """
        Fetch PortfolioAnalytics rows for the resolved run.
        """
        run = self._get_run(run_date, run_key)
        if not run:
            return []
        return (
            self.db.query(PortfolioAnalytics)
            .filter(PortfolioAnalytics.run_id == run.run_id)
            .all()
        )

    def get_top_ecl_drivers(
        self,
        current_period_date: date,
        current_run_key: int,
        limit: int = 20,
    ) -> List[TopECLDriver]:
        """
        Get top ECL drivers from portfolio_analytics for the run, ordered by ecl desc.
        """
        rows = self._get_portfolio_rows(current_period_date, current_run_key)
        if not rows:
            return []

        # Sort by ECL descending
        sorted_rows = sorted(rows, key=lambda r: _to_decimal(r.ecl), reverse=True)

        total_ecl = sum(_to_decimal(r.ecl) for r in sorted_rows)
        if total_ecl <= 0:
            total_ecl = Decimal("1")

        drivers: List[TopECLDriver] = []
        for idx, r in enumerate(sorted_rows[:limit], start=1):
            ecl_val = _to_decimal(r.ecl)
            pct = ecl_val / total_ecl * Decimal("100")

            drivers.append(
                TopECLDriver(
                    rank=idx,
                    account_number=r.account_number or "",
                    customer_name=r.customer_name or "",
                    portfolio=r.portfolio_name or "",
                    stage=r.stage or 0,
                    ead=_to_decimal(r.ead),
                    ecl=ecl_val,
                    ecl_pct_of_total=pct,
                    reason=r.reason or "",
                )
            )

        return drivers

    def get_high_risk_sectors(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[HighRiskSector]:
        """
        Get high-risk sectors by aggregating portfolio_analytics by portfolio_name.
        """
        rows = self._get_portfolio_rows(current_period_date, current_run_key)
        if not rows:
            return []

        by_sector: Dict[str, Dict[str, Decimal]] = {}
        total_ecl = Decimal("0")
        for r in rows:
            sector = r.portfolio_name or "Unspecified"
            if sector not in by_sector:
                by_sector[sector] = {
                    "count": Decimal("0"),
                    "ead": Decimal("0"),
                    "ecl": Decimal("0"),
                    "pd": Decimal("0"),
                    "lgd": Decimal("0"),
                }
            b = by_sector[sector]
            b["count"] += Decimal("1")
            b["ead"] += _to_decimal(r.ead)
            ecl_val = _to_decimal(r.ecl)
            b["ecl"] += ecl_val
            total_ecl += ecl_val

        if total_ecl <= 0:
            total_ecl = Decimal("1")

        sectors: List[HighRiskSector] = []
        for name, b in sorted(
            by_sector.items(), key=lambda x: _to_decimal(x[1]["ecl"]), reverse=True
        ):
            ecl_pct = b["ecl"] / total_ecl * Decimal("100")

            # For now we don't have PD/LGD in this table; leave as zero
            sectors.append(
                HighRiskSector(
                    sector=name,
                    exposure_count=int(b["count"]),
                    total_ead=b["ead"],
                    total_ecl=b["ecl"],
                    ecl_pct=ecl_pct,
                    avg_pd=Decimal("0"),
                    avg_lgd=Decimal("0"),
                    trend="➡️ Stable",
                )
            )

        return sectors

    def get_watchlist_exposures(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[WatchlistExposure]:
        """
        Get watchlist exposures.

        NOTE: There is no explicit watchlist flag in portfolio_analytics;
        this assumes that rows with a non-empty 'reason' that includes
        'watchlist' or similar can be treated as watchlist records.
        """
        rows = self._get_portfolio_rows(current_period_date, current_run_key)
        if not rows:
            return []

        watchlist: List[WatchlistExposure] = []
        for r in rows:
            reason = (r.reason or "").lower()
            if "watchlist" not in reason:
                continue

            watchlist.append(
                WatchlistExposure(
                    account_number=r.account_number or "",
                    customer_name=r.customer_name or "",
                    watchlist_reason=r.reason or "Watchlist",
                    exposure=_to_decimal(r.ead),
                    ecl=_to_decimal(r.ecl),
                    # We don't have days_on_watchlist; default to 0
                    days_on_watchlist=0,
                    action_required="Review for downgrade / remediation",
                )
            )

        return watchlist

    def get_restructured_book_impact(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[RestructuredBookImpact]:
        """
        Get restructured book impact.

        NOTE: portfolio_analytics currently does not contain explicit
        restructure flags, so this endpoint returns an empty list until
        a dedicated source table/flag is provided.
        """
        return []

    def get_concentration_risk(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[ConcentrationRisk]:
        """
        Get concentration risk analysis based on top customers and sectors.
        """
        rows = self._get_portfolio_rows(current_period_date, current_run_key)
        if not rows:
            return []

        # Metric 1: Top 10 customers total EAD
        sorted_by_ead = sorted(rows, key=lambda r: _to_decimal(r.ead), reverse=True)
        top10 = sorted_by_ead[:10]
        top10_ead = sum(_to_decimal(r.ead) for r in top10)

        # Total EAD for the portfolio
        total_ead = sum(_to_decimal(r.ead) for r in rows)
        if total_ead <= 0:
            total_ead = Decimal("1")

        top10_pct_portfolio = top10_ead / total_ead * Decimal("100")

        metrics: List[ConcentrationRisk] = []

        # Interpret pct_of_limit as concentration vs an internal 100% limit
        metrics.append(
            ConcentrationRisk(
                concentration_metric="Top 10 Customers as % of portfolio EAD",
                current=top10_ead,
                limit=total_ead,
                pct_of_limit=top10_pct_portfolio,
                status="✅" if top10_pct_portfolio < Decimal("50") else "⚠️" if top10_pct_portfolio < Decimal("75") else "❌",
            )
        )

        # Metric 2: Largest single customer
        if sorted_by_ead:
            largest = sorted_by_ead[0]
            largest_ead = _to_decimal(largest.ead)
            largest_pct = largest_ead / total_ead * Decimal("100")
            metrics.append(
                ConcentrationRisk(
                    concentration_metric="Largest Single Customer as % of portfolio EAD",
                    current=largest_ead,
                    limit=total_ead,
                    pct_of_limit=largest_pct,
                    status="✅" if largest_pct < Decimal("10") else "⚠️" if largest_pct < Decimal("25") else "❌",
                )
            )

        return metrics
