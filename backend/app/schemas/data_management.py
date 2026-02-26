"""
Data Management Pydantic Schemas
"""
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class DataFileBase(BaseModel):
    filename: str
    file_type: str
    file_size: int
    file_path: str
    status: str = "uploaded"

class DataFileCreate(DataFileBase):
    pass

class DataFileResponse(DataFileBase):
    id: int
    uploaded_at: Optional[datetime] = None
    processed_at: Optional[datetime] = None
    download_url: Optional[str] = None
    
    class Config:
        from_attributes = True
        populate_by_name = True
