"""
Data Management Service
"""
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from app.models.validation_models import DataFile
from app.schemas.data_management import DataFileCreate

class DataManagementService:
    def __init__(self, db: Session):
        self.db = db
    
    def create_data_file(self, file_data: DataFileCreate):
        """Create a new data file record"""
        from app.schemas.data_management import DataFileResponse
        db_file = DataFile(
            filename=file_data.filename,
            file_type=file_data.file_type,
            file_size=file_data.file_size,
            file_path=file_data.file_path,
            status=file_data.status,
            uploaded_at=datetime.now()
        )
        self.db.add(db_file)
        self.db.commit()
        self.db.refresh(db_file)
        return DataFileResponse.model_validate(db_file)
    
    def get_data_files(self, skip: int = 0, limit: int = 100, file_type: Optional[str] = None):
        """Get list of data files"""
        from app.schemas.data_management import DataFileResponse
        query = self.db.query(DataFile)
        if file_type:
            query = query.filter(DataFile.file_type == file_type)
        files = query.order_by(DataFile.uploaded_at.desc()).offset(skip).limit(limit).all()
        result = []
        for file in files:
            file_dict = DataFileResponse.model_validate(file).model_dump()
            file_dict['download_url'] = f"/api/v1/data-management/files/{file.id}/download"
            result.append(file_dict)
        return result
    
    def get_data_file(self, file_id: int):
        """Get a specific data file"""
        from app.schemas.data_management import DataFileResponse
        file = self.db.query(DataFile).filter(DataFile.id == file_id).first()
        if file:
            result = DataFileResponse.model_validate(file).model_dump()
            result['download_url'] = f"/api/v1/data-management/files/{file.id}/download"
            return result
        return None
    
    def delete_data_file(self, file_id: int) -> bool:
        """Delete a data file"""
        db_file = self.db.query(DataFile).filter(DataFile.id == file_id).first()
        if db_file:
            self.db.delete(db_file)
            self.db.commit()
            return True
        return False
    
    def update_file_status(self, file_id: int, status: str):
        """Update file status"""
        from app.schemas.data_management import DataFileResponse
        db_file = self.db.query(DataFile).filter(DataFile.id == file_id).first()
        if db_file:
            db_file.status = status
            if status == 'completed':
                db_file.processed_at = datetime.now()
            self.db.commit()
            self.db.refresh(db_file)
            result = DataFileResponse.model_validate(db_file).model_dump()
            result['download_url'] = f"/api/v1/data-management/files/{file_id}/download"
            return result
        return None
