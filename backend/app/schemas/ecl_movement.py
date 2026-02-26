"""
ECL Movement Bridge Schemas
"""
from pydantic import BaseModel
from typing import Optional
from decimal import Decimal
from datetime import date

class ECLMovementComponent(BaseModel):
    component_name: str
    current_period_value: Optional[Decimal] = None
    prior_period_value: Optional[Decimal] = None
    variance: Optional[Decimal] = None
    variance_pct: Optional[Decimal] = None
    notes: Optional[str] = None

class ECLMovementBridgeResponse(BaseModel):
    component: str
    current_period: Optional[Decimal] = None
    prior_period: Optional[Decimal] = None
    variance: Optional[Decimal] = None
    variance_pct: Optional[Decimal] = None
    notes: Optional[str] = None
    indent: Optional[bool] = None  # True for sub-rows (e.g. under Stage Migration, Parameter Changes)

    class Config:
        from_attributes = True
