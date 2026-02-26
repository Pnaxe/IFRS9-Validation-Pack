"""
GL Reconciliation Schemas
"""
from pydantic import BaseModel
from typing import Optional
from decimal import Decimal

class ECLReconciliation(BaseModel):
    portfolio: str
    model_ecl_lifetime: Decimal
    gl_ecl_posted: Decimal
    variance: Decimal
    variance_pct: Decimal
    status: str
    notes: Optional[str] = None
    
    class Config:
        from_attributes = True

class IISAlignment(BaseModel):
    portfolio: str
    model_iis: Decimal
    gl_iis: Decimal
    variance: Decimal
    variance_pct: Decimal
    status: str
    
    class Config:
        from_attributes = True

class WriteOffMovement(BaseModel):
    period: str
    writeoffs_model: Decimal
    writeoffs_gl: Decimal
    variance: Decimal
    status: str
    
    class Config:
        from_attributes = True
