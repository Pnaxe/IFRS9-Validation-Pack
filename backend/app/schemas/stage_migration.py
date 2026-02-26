"""
Stage Migration Schemas
"""
from pydantic import BaseModel
from typing import Optional
from decimal import Decimal

class StageMigrationSummary(BaseModel):
    from_stage: Optional[int] = None
    to_stage: Optional[int] = None
    count: int
    exposure_ead: Decimal
    ecl_impact: Decimal
    pct_of_portfolio: Decimal
    red_flag: Optional[str] = None
    
    class Config:
        from_attributes = True

class StageMigrationByPortfolio(BaseModel):
    portfolio: str
    stage_1_to_2: int
    stage_2_to_3: int
    stage_3_to_2: int
    stage_2_to_1: int
    net_movement: int
    ecl_impact: Decimal
    
    class Config:
        from_attributes = True

class RedFlagException(BaseModel):
    exception_type: str
    count: int
    exposure: Decimal
    description: str
    action_required: str
    
    class Config:
        from_attributes = True
