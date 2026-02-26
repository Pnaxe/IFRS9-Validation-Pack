"""
Validation Runs Schemas
"""
from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional

class ValidationRunBase(BaseModel):
    run_date: date
    fic_mis_date: date
    run_key: int
    validation_status: str
    total_exceptions: int = 0
    created_by: Optional[str] = None

class ValidationRunCreate(ValidationRunBase):
    pass

class ValidationRunResponse(ValidationRunBase):
    run_id: int
    created_date: datetime
    
    class Config:
        from_attributes = True
