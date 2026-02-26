"""
Data Quality Schemas
"""
from pydantic import BaseModel
from typing import Optional
from decimal import Decimal

class DataQualityScorecard(BaseModel):
    portfolio: str
    overall_score: Decimal
    missing_eir: int
    missing_ead: int
    negative_ead: int
    missing_maturity: int
    duplicates: int
    iis_inconsistency: int
    status: str
    
    class Config:
        from_attributes = True

class DataQualityCheckDetail(BaseModel):
    check_id: str
    check_name: str
    sql_logic: str
    severity: str
    current_period: int
    prior_period: int
    trend: str
    
    class Config:
        from_attributes = True
