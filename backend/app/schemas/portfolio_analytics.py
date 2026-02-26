"""
Portfolio Analytics Schemas
"""
from pydantic import BaseModel
from typing import Optional
from decimal import Decimal

class TopECLDriver(BaseModel):
    rank: int
    account_number: str
    customer_name: str
    portfolio: str
    stage: int
    ead: Decimal
    ecl: Decimal
    ecl_pct_of_total: Decimal
    reason: str
    
    class Config:
        from_attributes = True

class HighRiskSector(BaseModel):
    sector: str
    exposure_count: int
    total_ead: Decimal
    total_ecl: Decimal
    ecl_pct: Decimal
    avg_pd: Decimal
    avg_lgd: Decimal
    trend: str
    
    class Config:
        from_attributes = True

class WatchlistExposure(BaseModel):
    account_number: str
    customer_name: str
    watchlist_reason: str
    exposure: Decimal
    ecl: Decimal
    days_on_watchlist: int
    action_required: str
    
    class Config:
        from_attributes = True

class RestructuredBookImpact(BaseModel):
    restructure_type: str
    count: int
    total_ead: Decimal
    total_ecl: Decimal
    ecl_pct: Decimal
    avg_days_since_restructure: int
    status: str
    
    class Config:
        from_attributes = True

class ConcentrationRisk(BaseModel):
    concentration_metric: str
    current: Decimal
    limit: Decimal
    pct_of_limit: Decimal
    status: str
    
    class Config:
        from_attributes = True
