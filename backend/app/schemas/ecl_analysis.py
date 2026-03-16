"""
ECL Analysis Schemas
"""
from pydantic import BaseModel
from typing import List, Optional
from datetime import date
from decimal import Decimal


class KeyValueBreakdown(BaseModel):
    name: str
    accounts: int
    carrying_amount: Decimal
    ead: Decimal
    ecl_12m: Decimal
    ecl_lifetime: Decimal


class TopExposure(BaseModel):
    account_number: str
    customer_name: str
    currency: Optional[str] = None
    stage: Optional[int] = None
    ead: Decimal
    carrying_amount: Decimal
    ecl_lifetime: Decimal
    variance_ead_vs_eop: Decimal


class OverallTotals(BaseModel):
    accounts: int
    carrying_amount: Decimal
    ead: Decimal
    ecl_12m: Decimal
    ecl_lifetime: Decimal


class EadVsEopSummary(BaseModel):
    total_carrying_amount: Decimal
    total_ead: Decimal
    total_variance: Decimal
    variance_pct: Decimal
    ead_higher_accounts: int
    eop_higher_accounts: int
    equal_accounts: int


class LossAllowanceMovement(BaseModel):
    opening_allowance: Decimal
    new_assets: Decimal
    stage_transfer_up: Decimal
    stage_transfer_down: Decimal
    derecognized_assets: Decimal
    ecl_increases: Decimal
    ecl_decreases: Decimal
    closing_allowance: Decimal


class ECLAnalysisResponse(BaseModel):
    overall: OverallTotals
    by_currency: List[KeyValueBreakdown]
    by_stage: List[KeyValueBreakdown]
    by_segment: List[KeyValueBreakdown]
    by_portfolio: List[KeyValueBreakdown]
    by_delinquency: List[KeyValueBreakdown]
    top_exposures: List[TopExposure]
    currency_exposure: List[KeyValueBreakdown]
    ead_vs_eop: EadVsEopSummary
    ead_vs_eop_top: List[TopExposure]
    loss_allowance: LossAllowanceMovement


class DimRunECL(BaseModel):
    date: date
    run_key: int
    status: str
    has_data: bool
