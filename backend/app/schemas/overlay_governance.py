"""
Overlay Governance Schemas
"""
from pydantic import BaseModel
from typing import Optional
from decimal import Decimal
from datetime import date

class OverlaySummary(BaseModel):
    overlay_id: str
    overlay_name: str
    business_rationale: str
    portfolio_affected: str
    ecl_impact: Decimal
    direction: str
    status: str
    
    class Config:
        from_attributes = True

class OverlayDetail(BaseModel):
    overlay_id: str
    quantitative_impact: Decimal
    accounts_affected: int
    avg_ecl_increase_per_account: Decimal
    validation_check: str
    documentation_link: Optional[str] = None
    
    class Config:
        from_attributes = True

class OverlayDirectionalConsistency(BaseModel):
    overlay_id: str
    expected_direction: str
    actual_direction: str
    consistency: str
    status: str
    
    class Config:
        from_attributes = True
