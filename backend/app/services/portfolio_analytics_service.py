"""
Portfolio Analytics Service
"""
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Dict
from decimal import Decimal
import json
from urllib import request, error
from app.schemas.portfolio_analytics import (
    TopECLDriver,
    HighRiskSector,
    WatchlistExposure,
    RestructuredBookImpact,
    ConcentrationRisk,
)
from app.models.validation_models import FCTReportingLine
from app.config import settings


def _to_decimal(val) -> Decimal:
    if val is None:
        return Decimal("0")
    if isinstance(val, Decimal):
        return val
    try:
        return Decimal(str(val))
    except Exception:
        return Decimal("0")


def _to_stage(value, desc) -> int:
    if value is not None:
        try:
            return int(value)
        except Exception:
            pass
    if desc:
        s = str(desc).strip().lower()
        if "stage 1" in s:
            return 1
        if "stage 2" in s:
            return 2
        if "stage 3" in s:
            return 3
    return 0


class PortfolioAnalyticsService:
    def __init__(self, db: Session):
        self.db = db

    def _get_rows(self, run_date: date, run_key: int) -> List[FCTReportingLine]:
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

    def get_top_ecl_drivers(
        self,
        current_period_date: date,
        current_run_key: int,
        limit: int = 20,
    ) -> List[TopECLDriver]:
        rows = self._get_rows(current_period_date, current_run_key)
        if not rows:
            return []

        sorted_rows = sorted(rows, key=lambda r: self._ecl(r), reverse=True)
        total_ecl = sum(self._ecl(r) for r in sorted_rows)
        if total_ecl <= 0:
            total_ecl = Decimal("1")

        drivers: List[TopECLDriver] = []
        for idx, r in enumerate(sorted_rows[:limit], start=1):
            ecl_val = self._ecl(r)
            ead_val = self._ead(r)
            stage = _to_stage(r.n_curr_ifrs_stage_skey, r.n_stage_descr)
            reason = "High ECL account"
            if stage >= 3:
                reason = "Stage 3 exposure"
            elif (r.n_delinquent_days or 0) > 30:
                reason = "High delinquency"

            drivers.append(
                TopECLDriver(
                    rank=idx,
                    account_number=r.n_account_number or "",
                    customer_name=r.n_partner_name or "",
                    portfolio=self._portfolio(r),
                    stage=stage,
                    ead=ead_val,
                    ecl=ecl_val,
                    ecl_pct_of_total=(ecl_val / total_ecl) * Decimal("100"),
                    reason=reason,
                )
            )
        return drivers

    def get_high_risk_sectors(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[HighRiskSector]:
        rows = self._get_rows(current_period_date, current_run_key)
        if not rows:
            return []

        by_sector: Dict[str, Dict[str, Decimal]] = {}
        total_ecl = Decimal("0")
        for r in rows:
            sector = self._portfolio(r)
            if sector not in by_sector:
                by_sector[sector] = {
                    "count": Decimal("0"),
                    "ead": Decimal("0"),
                    "ecl": Decimal("0"),
                    "pd_sum": Decimal("0"),
                    "lgd_sum": Decimal("0"),
                }
            bucket = by_sector[sector]
            ead = self._ead(r)
            ecl = self._ecl(r)
            pd = _to_decimal(r.n_twelve_months_pd or r.n_pd_percent)
            lgd = _to_decimal(r.n_lgd_percent)
            bucket["count"] += Decimal("1")
            bucket["ead"] += ead
            bucket["ecl"] += ecl
            bucket["pd_sum"] += pd
            bucket["lgd_sum"] += lgd
            total_ecl += ecl

        if total_ecl <= 0:
            total_ecl = Decimal("1")

        sectors: List[HighRiskSector] = []
        for sector, b in sorted(by_sector.items(), key=lambda x: x[1]["ecl"], reverse=True):
            cnt = int(b["count"])
            avg_pd = (b["pd_sum"] / b["count"]) if b["count"] > 0 else Decimal("0")
            avg_lgd = (b["lgd_sum"] / b["count"]) if b["count"] > 0 else Decimal("0")
            sectors.append(
                HighRiskSector(
                    sector=sector,
                    exposure_count=cnt,
                    total_ead=b["ead"],
                    total_ecl=b["ecl"],
                    ecl_pct=(b["ecl"] / total_ecl) * Decimal("100"),
                    avg_pd=avg_pd,
                    avg_lgd=avg_lgd,
                    trend="Stable",
                )
            )
        return sectors

    def get_watchlist_exposures(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[WatchlistExposure]:
        rows = self._get_rows(current_period_date, current_run_key)
        if not rows:
            return []

        watchlist: List[WatchlistExposure] = []
        for r in rows:
            stage = _to_stage(r.n_curr_ifrs_stage_skey, r.n_stage_descr)
            dpd = r.n_delinquent_days or 0
            if stage < 2 and dpd < 30:
                continue

            reason = "Stage 2+ exposure" if stage >= 2 else "Past due >= 30 days"
            watchlist.append(
                WatchlistExposure(
                    account_number=r.n_account_number or "",
                    customer_name=r.n_partner_name or "",
                    watchlist_reason=reason,
                    exposure=self._ead(r),
                    ecl=self._ecl(r),
                    days_on_watchlist=int(dpd),
                    action_required="Review and monitor account",
                )
            )
        return watchlist

    def get_restructured_book_impact(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[RestructuredBookImpact]:
        rows = self._get_rows(current_period_date, current_run_key)
        if not rows:
            return []

        flagged = [r for r in rows if int(r.n_in_cooling_period_flag or 0) == 1]
        if not flagged:
            return []

        total_ecl = sum(self._ecl(r) for r in flagged)
        total_ead = sum(self._ead(r) for r in flagged)
        total_cnt = len(flagged)
        ecl_pct = (total_ecl / total_ead * Decimal("100")) if total_ead > 0 else Decimal("0")
        status = "Review" if ecl_pct > Decimal("5") else "Normal"

        return [
            RestructuredBookImpact(
                restructure_type="Cooling period accounts",
                count=total_cnt,
                total_ead=total_ead,
                total_ecl=total_ecl,
                ecl_pct=ecl_pct,
                avg_days_since_restructure=0,
                status=status,
            )
        ]

    def get_concentration_risk(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[ConcentrationRisk]:
        rows = self._get_rows(current_period_date, current_run_key)
        if not rows:
            return []

        sorted_by_ead = sorted(rows, key=lambda r: self._ead(r), reverse=True)
        total_ead = sum(self._ead(r) for r in rows)
        if total_ead <= 0:
            total_ead = Decimal("1")

        top10_ead = sum(self._ead(r) for r in sorted_by_ead[:10])
        top10_pct = top10_ead / total_ead * Decimal("100")
        result: List[ConcentrationRisk] = [
            ConcentrationRisk(
                concentration_metric="Top 10 Customers as % of portfolio EAD",
                current=top10_ead,
                limit=total_ead,
                pct_of_limit=top10_pct,
                status="Pass" if top10_pct < Decimal("50") else "Review" if top10_pct < Decimal("75") else "Fail",
            )
        ]

        if sorted_by_ead:
            largest = self._ead(sorted_by_ead[0])
            largest_pct = largest / total_ead * Decimal("100")
            result.append(
                ConcentrationRisk(
                    concentration_metric="Largest Single Customer as % of portfolio EAD",
                    current=largest,
                    limit=total_ead,
                    pct_of_limit=largest_pct,
                    status="Pass" if largest_pct < Decimal("10") else "Review" if largest_pct < Decimal("25") else "Fail",
                )
            )
        return result

    def _build_ai_payload(self, current_period_date: date, current_run_key: int) -> Dict:
        rows = self._get_rows(current_period_date, current_run_key)
        total_accounts = len(rows)
        total_ead = sum(self._ead(r) for r in rows)
        total_ecl = sum(self._ecl(r) for r in rows)

        top_drivers = self.get_top_ecl_drivers(current_period_date, current_run_key, limit=10)
        high_risk = self.get_high_risk_sectors(current_period_date, current_run_key)[:10]
        watchlist = self.get_watchlist_exposures(current_period_date, current_run_key)
        concentration = self.get_concentration_risk(current_period_date, current_run_key)

        return {
            "period": str(current_period_date),
            "run_key": current_run_key,
            "portfolio_summary": {
                "total_accounts": total_accounts,
                "total_ead": str(total_ead),
                "total_lifetime_ecl": str(total_ecl),
            },
            "top_ecl_drivers": [
                {
                    "rank": d.rank,
                    "account_number": d.account_number,
                    "portfolio": d.portfolio,
                    "stage": d.stage,
                    "ead": str(d.ead),
                    "ecl": str(d.ecl),
                    "ecl_pct_of_total": str(d.ecl_pct_of_total),
                }
                for d in top_drivers
            ],
            "high_risk_sectors": [
                {
                    "sector": s.sector,
                    "exposure_count": s.exposure_count,
                    "total_ead": str(s.total_ead),
                    "total_ecl": str(s.total_ecl),
                    "ecl_pct": str(s.ecl_pct),
                    "avg_pd": str(s.avg_pd),
                    "avg_lgd": str(s.avg_lgd),
                }
                for s in high_risk
            ],
            "watchlist_summary": {
                "watchlist_accounts": len(watchlist),
                "watchlist_total_ead": str(sum(_to_decimal(w.exposure) for w in watchlist)),
                "watchlist_total_ecl": str(sum(_to_decimal(w.ecl) for w in watchlist)),
            },
            "concentration_risk": [
                {
                    "metric": c.concentration_metric,
                    "current": str(c.current),
                    "limit": str(c.limit),
                    "pct_of_limit": str(c.pct_of_limit),
                    "status": c.status,
                }
                for c in concentration
            ],
        }

    def get_ai_analysis(self, current_period_date: date, current_run_key: int) -> Dict:
        metrics = self._build_ai_payload(current_period_date, current_run_key)
        if not settings.ANTHROPIC_API_KEY:
            return {
                "current_period_date": str(current_period_date),
                "current_run_key": current_run_key,
                "model": "local-heuristic",
                "analysis": self._build_local_analysis(metrics, "Claude key missing"),
                "metrics": metrics,
            }

        system_prompt = (
            "You are a senior IFRS9 credit risk analyst. "
            "Analyze portfolio metrics and produce concise, practical management insights. "
            "Focus on risk drivers, concentrations, watchlist implications, and recommended actions."
        )
        user_prompt = (
            "Analyze the selected portfolio period metrics below.\n"
            "Return markdown with sections:\n"
            "1) Executive Summary\n"
            "2) Key Risk Drivers\n"
            "3) Concentration & Sector Risk\n"
            "4) Watchlist Insights\n"
            "5) Recommended Actions (prioritized)\n\n"
            f"Metrics JSON:\n{json.dumps(metrics, indent=2)}"
        )

        body = json.dumps(
            {
                "model": settings.ANTHROPIC_MODEL,
                "max_tokens": 1200,
                "system": system_prompt,
                "messages": [{"role": "user", "content": user_prompt}],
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
                "current_period_date": str(current_period_date),
                "current_run_key": current_run_key,
                "model": "local-heuristic",
                "analysis": self._build_local_analysis(metrics, f"Claude API error {e.code}"),
                "metrics": metrics,
                "fallback_reason": details,
            }
        except Exception as e:
            return {
                "current_period_date": str(current_period_date),
                "current_run_key": current_run_key,
                "model": "local-heuristic",
                "analysis": self._build_local_analysis(metrics, f"Claude request failed: {e}"),
                "metrics": metrics,
            }

        text_blocks = payload.get("content", [])
        analysis_text = "\n\n".join(
            b.get("text", "") for b in text_blocks if b.get("type") == "text"
        ).strip()
        if not analysis_text:
            return {
                "current_period_date": str(current_period_date),
                "current_run_key": current_run_key,
                "model": "local-heuristic",
                "analysis": self._build_local_analysis(metrics, "Claude returned no text"),
                "metrics": metrics,
            }

        return {
            "current_period_date": str(current_period_date),
            "current_run_key": current_run_key,
            "model": settings.ANTHROPIC_MODEL,
            "analysis": analysis_text,
            "metrics": metrics,
        }

    def _build_local_analysis(self, metrics: Dict, reason: str) -> str:
        top = metrics.get("top_ecl_drivers", [])
        sectors = metrics.get("high_risk_sectors", [])
        conc = metrics.get("concentration_risk", [])
        watch = metrics.get("watchlist_summary", {})

        lines = [
            f"Executive Summary: Local fallback analysis was used ({reason}).",
            f"- Period: {metrics.get('period')} | Run Key: {metrics.get('run_key')}",
            f"- Total Accounts: {metrics.get('portfolio_summary', {}).get('total_accounts', 0)}",
            f"- Total EAD: {metrics.get('portfolio_summary', {}).get('total_ead', '0')}",
            f"- Total Lifetime ECL: {metrics.get('portfolio_summary', {}).get('total_lifetime_ecl', '0')}",
            "",
            "Key Risk Drivers:",
        ]
        for d in top[:3]:
            lines.append(
                f"- #{d.get('rank')}: Account {d.get('account_number')} ({d.get('portfolio')}), "
                f"Stage {d.get('stage')}, ECL {d.get('ecl')}, EAD {d.get('ead')}"
            )
        lines.append("")
        lines.append("Concentration & Sector Risk:")
        for s in sectors[:3]:
            lines.append(
                f"- {s.get('sector')}: ECL {s.get('total_ecl')} ({s.get('ecl_pct')}% of total), "
                f"EAD {s.get('total_ead')}, accounts {s.get('exposure_count')}"
            )
        for c in conc:
            lines.append(
                f"- {c.get('metric')}: {c.get('pct_of_limit')}% of limit ({c.get('status')})"
            )
        lines.append("")
        lines.append("Watchlist Insights:")
        lines.append(
            f"- Watchlist accounts: {watch.get('watchlist_accounts', 0)}, "
            f"EAD: {watch.get('watchlist_total_ead', '0')}, ECL: {watch.get('watchlist_total_ecl', '0')}"
        )
        lines.append("")
        lines.append("Recommended Actions:")
        lines.append("- Review top Stage 2/3 exposures and validate SICR/default triggers.")
        lines.append("- Deep-dive highest ECL sectors and set targeted remediation plans.")
        lines.append("- Monitor concentration thresholds and enforce portfolio limits.")
        return "\n".join(lines)
