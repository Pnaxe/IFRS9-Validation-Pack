"""
Parameter Validation Schemas
"""
from pydantic import BaseModel
from typing import Optional
from decimal import Decimal

class PDValidationSummary(BaseModel):
    portfolio: str
    current_avg_pd_12m: Decimal
    prior_avg_pd_12m: Decimal
    change_pct: Decimal
    observed_default_rate: Decimal
    pd_vs_observed: Decimal
    status: str
    
    class Config:
        from_attributes = True

class PDSegmentHeatmap(BaseModel):
    portfolio: str
    stage_1: Decimal
    stage_2_0_30: Decimal
    stage_2_31_60: Decimal
    stage_2_61_90: Decimal
    stage_2_91_plus: Decimal
    stage_3: Decimal
    
    class Config:
        from_attributes = True

class LGDValidationSummary(BaseModel):
    portfolio: str
    current_avg_lgd: Decimal
    prior_avg_lgd: Decimal
    change_pct: Decimal
    recovery_trend: str
    lgd_vs_collateral_coverage: Decimal
    status: str
    
    class Config:
        from_attributes = True

class EADValidationSummary(BaseModel):
    portfolio: str
    avg_limit_utilisation: Decimal
    prior_utilisation: Decimal
    change_pct: Decimal
    ccf_stability: str
    status: str
    
    class Config:
        from_attributes = True
