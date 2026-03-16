"""
Parameter Validation Service
"""
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Dict, Optional
from decimal import Decimal
from app.schemas.parameter_validation import (
    PDValidationSummary,
    LGDValidationSummary,
    EADValidationSummary,
    PDSegmentHeatmap,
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


def _pct_change(current: Decimal, prior: Decimal) -> Decimal:
    if prior == 0:
        return Decimal("0")
    return ((current - prior) / prior) * Decimal("100")


def _to_stage(value, desc) -> int:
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
    return 0


class ParameterValidationService:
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

    def _portfolio(self, r: FCTReportingLine) -> str:
        return r.n_prod_segment or r.n_prod_name or "Unspecified"

    def _group_by_portfolio(self, rows: List[FCTReportingLine]) -> Dict[str, List[FCTReportingLine]]:
        grouped: Dict[str, List[FCTReportingLine]] = {}
        for r in rows:
            grouped.setdefault(self._portfolio(r), []).append(r)
        return grouped

    def _status_for_change(self, change_pct: Decimal) -> str:
        abs_change = abs(change_pct)
        if abs_change <= Decimal("10"):
            return "Pass"
        if abs_change <= Decimal("25"):
            return "Review"
        return "Fail"

    def get_pd_validation_summary(
        self,
        current_period_date: date,
        prior_period_date: Optional[date],
        current_run_key: int,
        prior_run_key: Optional[int],
    ) -> List[PDValidationSummary]:
        prior_period_date = prior_period_date or current_period_date
        prior_run_key = prior_run_key if prior_run_key is not None else current_run_key
        current = self._group_by_portfolio(self._rows(current_period_date, current_run_key))
        prior = self._group_by_portfolio(self._rows(prior_period_date, prior_run_key))
        portfolios = sorted(set(current.keys()) | set(prior.keys()))
        if not portfolios:
            return []

        result: List[PDValidationSummary] = []
        for p in portfolios:
            cur_rows = current.get(p, [])
            prv_rows = prior.get(p, [])
            cur_avg = (
                sum(_to_decimal(r.n_twelve_months_pd or r.n_pd_percent) for r in cur_rows) / Decimal(len(cur_rows))
                if cur_rows else Decimal("0")
            )
            prv_avg = (
                sum(_to_decimal(r.n_twelve_months_pd or r.n_pd_percent) for r in prv_rows) / Decimal(len(prv_rows))
                if prv_rows else Decimal("0")
            )
            change = _pct_change(cur_avg, prv_avg)
            observed_rate = (
                Decimal(sum(1 for r in cur_rows if _to_stage(r.n_curr_ifrs_stage_skey, r.n_stage_descr) == 3))
                / Decimal(len(cur_rows))
                if cur_rows else Decimal("0")
            )
            pd_vs_observed = (cur_avg / observed_rate) if observed_rate != 0 else Decimal("0")
            result.append(
                PDValidationSummary(
                    portfolio=p,
                    current_avg_pd_12m=cur_avg.quantize(Decimal("0.0001")),
                    prior_avg_pd_12m=prv_avg.quantize(Decimal("0.0001")),
                    change_pct=change.quantize(Decimal("0.01")),
                    observed_default_rate=observed_rate.quantize(Decimal("0.0001")),
                    pd_vs_observed=pd_vs_observed.quantize(Decimal("0.0001")),
                    status=self._status_for_change(change),
                )
            )
        return result

    def get_pd_heatmap(
        self,
        current_period_date: date,
        current_run_key: int,
    ) -> List[PDSegmentHeatmap]:
        grouped = self._group_by_portfolio(self._rows(current_period_date, current_run_key))
        if not grouped:
            return []

        def _avg(vals: List[Decimal]) -> Decimal:
            return (sum(vals) / Decimal(len(vals))) if vals else Decimal("0")

        result: List[PDSegmentHeatmap] = []
        for p, rows in sorted(grouped.items(), key=lambda x: x[0]):
            stage_1_vals: List[Decimal] = []
            s2_0_30: List[Decimal] = []
            s2_31_60: List[Decimal] = []
            s2_61_90: List[Decimal] = []
            s2_91_plus: List[Decimal] = []
            stage_3_vals: List[Decimal] = []

            for r in rows:
                pd = _to_decimal(r.n_twelve_months_pd or r.n_pd_percent)
                stage = _to_stage(r.n_curr_ifrs_stage_skey, r.n_stage_descr)
                dpd = int(r.n_delinquent_days or 0)
                if stage == 1:
                    stage_1_vals.append(pd)
                elif stage == 2:
                    if dpd <= 30:
                        s2_0_30.append(pd)
                    elif dpd <= 60:
                        s2_31_60.append(pd)
                    elif dpd <= 90:
                        s2_61_90.append(pd)
                    else:
                        s2_91_plus.append(pd)
                elif stage == 3:
                    stage_3_vals.append(pd)

            result.append(
                PDSegmentHeatmap(
                    portfolio=p,
                    stage_1=_avg(stage_1_vals).quantize(Decimal("0.0001")),
                    stage_2_0_30=_avg(s2_0_30).quantize(Decimal("0.0001")),
                    stage_2_31_60=_avg(s2_31_60).quantize(Decimal("0.0001")),
                    stage_2_61_90=_avg(s2_61_90).quantize(Decimal("0.0001")),
                    stage_2_91_plus=_avg(s2_91_plus).quantize(Decimal("0.0001")),
                    stage_3=_avg(stage_3_vals).quantize(Decimal("0.0001")),
                )
            )
        return result

    def get_lgd_validation_summary(
        self,
        current_period_date: date,
        prior_period_date: Optional[date],
        current_run_key: int,
        prior_run_key: Optional[int],
    ) -> List[LGDValidationSummary]:
        prior_period_date = prior_period_date or current_period_date
        prior_run_key = prior_run_key if prior_run_key is not None else current_run_key
        current = self._group_by_portfolio(self._rows(current_period_date, current_run_key))
        prior = self._group_by_portfolio(self._rows(prior_period_date, prior_run_key))
        portfolios = sorted(set(current.keys()) | set(prior.keys()))
        if not portfolios:
            return []

        out: List[LGDValidationSummary] = []
        for p in portfolios:
            cur_rows = current.get(p, [])
            prv_rows = prior.get(p, [])
            cur_avg = (
                sum(_to_decimal(r.n_lgd_percent) for r in cur_rows) / Decimal(len(cur_rows))
                if cur_rows else Decimal("0")
            )
            prv_avg = (
                sum(_to_decimal(r.n_lgd_percent) for r in prv_rows) / Decimal(len(prv_rows))
                if prv_rows else Decimal("0")
            )
            change = _pct_change(cur_avg, prv_avg)

            coll_sum = sum(_to_decimal(r.n_collateral_amount) for r in cur_rows)
            ead_sum = sum(_to_decimal(r.n_exposure_at_default_ncy or r.n_exposure_at_default_rcy) for r in cur_rows)
            coverage = (coll_sum / ead_sum) if ead_sum > 0 else Decimal("0")
            if change > Decimal("5"):
                trend = "Higher LGD"
            elif change < Decimal("-5"):
                trend = "Improving recoveries"
            else:
                trend = "Stable"

            out.append(
                LGDValidationSummary(
                    portfolio=p,
                    current_avg_lgd=cur_avg.quantize(Decimal("0.0001")),
                    prior_avg_lgd=prv_avg.quantize(Decimal("0.0001")),
                    change_pct=change.quantize(Decimal("0.01")),
                    recovery_trend=trend,
                    lgd_vs_collateral_coverage=coverage.quantize(Decimal("0.0001")),
                    status=self._status_for_change(change),
                )
            )
        return out

    def get_ead_validation_summary(
        self,
        current_period_date: date,
        prior_period_date: Optional[date],
        current_run_key: int,
        prior_run_key: Optional[int],
    ) -> List[EADValidationSummary]:
        prior_period_date = prior_period_date or current_period_date
        prior_run_key = prior_run_key if prior_run_key is not None else current_run_key
        current = self._group_by_portfolio(self._rows(current_period_date, current_run_key))
        prior = self._group_by_portfolio(self._rows(prior_period_date, prior_run_key))
        portfolios = sorted(set(current.keys()) | set(prior.keys()))
        if not portfolios:
            return []

        def _util(rows: List[FCTReportingLine]) -> Decimal:
            if not rows:
                return Decimal("0")
            ratios: List[Decimal] = []
            for r in rows:
                ead = _to_decimal(r.n_exposure_at_default_ncy or r.n_exposure_at_default_rcy)
                carrying = _to_decimal(r.n_carrying_amount_ncy or r.n_carrying_amount_rcy)
                if ead > 0:
                    ratios.append(carrying / ead)
            return (sum(ratios) / Decimal(len(ratios))) if ratios else Decimal("0")

        result: List[EADValidationSummary] = []
        for p in portfolios:
            cur_util = _util(current.get(p, []))
            prv_util = _util(prior.get(p, []))
            change = _pct_change(cur_util, prv_util)

            if abs(change) <= Decimal("5"):
                ccf_stability = "Stable"
            elif change > 0:
                ccf_stability = "Higher CCFs"
            else:
                ccf_stability = "Lower CCFs"

            result.append(
                EADValidationSummary(
                    portfolio=p,
                    avg_limit_utilisation=cur_util.quantize(Decimal("0.0001")),
                    prior_utilisation=prv_util.quantize(Decimal("0.0001")),
                    change_pct=change.quantize(Decimal("0.01")),
                    ccf_stability=ccf_stability,
                    status=self._status_for_change(change),
                )
            )
        return result
