"""
Data Management API Endpoints
"""
import logging
import traceback
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.schemas.data_management import DataFileResponse, DataFileCreate
from app.services.data_management_service import DataManagementService
import os
from pathlib import Path

logger = logging.getLogger(__name__)
router = APIRouter()

# Uploads directory: use absolute path so it works regardless of CWD
_here = Path(__file__).resolve().parent
UPLOAD_DIR = (_here / ".." / ".." / ".." / "uploads").resolve()
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def _file_response_to_dict(obj) -> dict:
    """Convert DataFileResponse or ORM to a JSON-serializable dict."""
    if hasattr(obj, "model_dump"):
        d = obj.model_dump()
    elif hasattr(obj, "__dict__"):
        d = {
            "id": getattr(obj, "id", None),
            "filename": getattr(obj, "filename", None),
            "file_type": getattr(obj, "file_type", None),
            "file_size": getattr(obj, "file_size", None),
            "file_path": getattr(obj, "file_path", None),
            "status": getattr(obj, "status", None),
            "uploaded_at": getattr(obj, "uploaded_at", None),
            "processed_at": getattr(obj, "processed_at", None),
            "download_url": getattr(obj, "download_url", None),
        }
    else:
        d = dict(obj) if isinstance(obj, dict) else {}
    # Ensure datetimes are ISO strings for JSON
    for key in ("uploaded_at", "processed_at"):
        if key in d and d[key] is not None and hasattr(d[key], "isoformat"):
            d[key] = d[key].isoformat()
    if "download_url" not in d or not d["download_url"]:
        d["download_url"] = f"/api/v1/data-management/files/{d.get('id')}/download"
    return d


@router.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    file_type: str = Form(..., description="Type of data file (e.g. ecl_data, outcome_events)"),
    db: Session = Depends(get_db)
):
    """
    Upload a data file
    """
    try:
        # Validate file type
        allowed_types = ['ecl_data', 'stage_migration', 'data_quality', 'parameters',
                        'portfolio', 'gl_data', 'overlay', 'outcome_events']
        if file_type not in allowed_types:
            raise HTTPException(status_code=400, detail=f"Invalid file type. Allowed types: {allowed_types}")

        # Validate file extension
        if not file.filename or not file.filename.lower().endswith('.csv'):
            raise HTTPException(status_code=400, detail="Only CSV files are supported")

        # Save file to disk
        safe_name = f"{file_type}_{file.filename}"
        file_path = UPLOAD_DIR / safe_name
        content = await file.read()
        with open(file_path, "wb") as buffer:
            buffer.write(content)

        # Create database record
        service = DataManagementService(db)
        file_data = DataFileCreate(
            filename=file.filename,
            file_type=file_type,
            file_size=len(content),
            file_path=str(file_path),
            status='uploaded'
        )
        result = service.create_data_file(file_data)
        return _file_response_to_dict(result)
    except HTTPException:
        raise
    except Exception as e:
        import traceback
        err_msg = str(e)
        # Always print so it shows in the server terminal
        print("=" * 60)
        print("DATA MANAGEMENT UPLOAD ERROR:", err_msg)
        print(traceback.format_exc())
        print("=" * 60)
        logger.exception("Upload failed: %s", e)
        if "data_files" in err_msg or "no such table" in err_msg.lower() or "doesn't exist" in err_msg.lower():
            err_msg = f"{err_msg} Run 'python manage.py initdb' to create the data_files table."
        raise HTTPException(status_code=500, detail=err_msg)

@router.get("/files", response_model=List[DataFileResponse])
async def get_files(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    file_type: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Get list of uploaded files
    """
    try:
        service = DataManagementService(db)
        result = service.get_data_files(skip=skip, limit=limit, file_type=file_type)
        # Add download URLs
        for file in result:
            if 'download_url' not in file or not file['download_url']:
                file['download_url'] = f"/api/v1/data-management/files/{file['id']}/download"
        return result
    except Exception as e:
        # Return empty list instead of error if table doesn't exist
        return []

@router.get("/files/{file_id}", response_model=DataFileResponse)
async def get_file(
    file_id: int,
    db: Session = Depends(get_db)
):
    """
    Get specific file details
    """
    try:
        service = DataManagementService(db)
        result = service.get_data_file(file_id)
        if not result:
            raise HTTPException(status_code=404, detail="File not found")
        if 'download_url' not in result or not result['download_url']:
            result['download_url'] = f"/api/v1/data-management/files/{file_id}/download"
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/files/{file_id}/download")
async def download_file(
    file_id: int,
    db: Session = Depends(get_db)
):
    """
    Download a file
    """
    try:
        service = DataManagementService(db)
        file_record = service.get_data_file(file_id)
        if not file_record:
            raise HTTPException(status_code=404, detail="File not found")
        
        file_path = file_record.get('file_path')
        if not os.path.exists(file_path):
            raise HTTPException(status_code=404, detail="File not found on disk")
        
        from fastapi.responses import FileResponse
        return FileResponse(
            path=file_path,
            filename=file_record.get('filename', 'download.csv'),
            media_type='text/csv'
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/files/{file_id}")
async def delete_file(
    file_id: int,
    db: Session = Depends(get_db)
):
    """
    Delete a file
    """
    try:
        service = DataManagementService(db)
        file_record = service.get_data_file(file_id)
        if not file_record:
            raise HTTPException(status_code=404, detail="File not found")
        
        # Delete physical file
        file_path = file_record.get('file_path')
        if file_path and os.path.exists(file_path):
            os.remove(file_path)
        
        # Delete database record
        service.delete_data_file(file_id)
        return {"message": "File deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/files/{file_id}/process", response_model=DataFileResponse)
async def process_file(
    file_id: int,
    db: Session = Depends(get_db)
):
    """
    Process/import a file
    """
    try:
        service = DataManagementService(db)
        file_record = service.get_data_file(file_id)
        if not file_record:
            raise HTTPException(status_code=404, detail="File not found")
        
        # Update status to processing
        result = service.update_file_status(file_id, 'processing')
        
        # TODO: Implement actual file processing logic here
        # For now, just update status to completed after a delay
        # In production, this would trigger an async task
        
        if result:
            if isinstance(result, dict):
                if 'download_url' not in result or not result['download_url']:
                    result['download_url'] = f"/api/v1/data-management/files/{file_id}/download"
            elif hasattr(result, 'download_url'):
                if not result.download_url:
                    result.download_url = f"/api/v1/data-management/files/{file_id}/download"
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/template/{file_type}")
async def download_template(
    file_type: str
):
    """
    Download CSV template for a specific file type
    """
    try:
        # Generate template CSV content based on file type
        templates = {
            'ecl_data': 'account_number,portfolio,stage,ecl_amount,ead,pd,lgd\nACC001,Retail,2,12500.00,100000.00,0.025,0.45\nACC002,Corporate,1,5000.00,50000.00,0.015,0.40',
            'outcome_events': 'account_number,event_type,event_date,amount,description\nACC001,DEFAULT,2025-03-15,12500.00,Default after 90 DPD\nACC002,WRITEOFF,2025-04-20,8750.50,Written off',
            'stage_migration': 'account_number,prior_stage,current_stage,migration_date,reason\nACC001,1,2,2025-03-15,Significant increase in credit risk\nACC002,2,3,2025-04-20,Default event',
            'parameters': 'portfolio,parameter_type,value,effective_date\nRetail,PD,0.025,2025-03-01\nCorporate,LGD,0.45,2025-03-01',
            'data_quality': 'portfolio,check_type,status,issues\nRetail,Completeness,Pass,0\nCorporate,Completeness,Warning,2',
            'portfolio': 'portfolio,sector,exposure,ecl\nRetail,Consumer,1000000,50000\nCorporate,Manufacturing,2000000,100000',
            'gl_data': 'portfolio,gl_balance,model_ecl,variance\nRetail,50000,50000,0\nCorporate,100000,100000,0',
            'overlay': 'overlay_id,overlay_name,portfolio,ecl_impact,direction\nOV001,Management Overlay 1,Retail,5000,Increase\nOV002,Management Overlay 2,Corporate,3000,Decrease'
        }
        
        if file_type not in templates:
            raise HTTPException(status_code=400, detail=f"Template not available for file type: {file_type}")
        
        from fastapi.responses import Response
        return Response(
            content=templates[file_type],
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename={file_type}_template.csv"}
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/source-status")
async def get_source_status(
    db: Session = Depends(get_db)
):
    """
    Get source staging table status (stg_*), including row counts by run/date,
    freshness, and recent upload/process history.
    """
    try:
        service = DataManagementService(db)
        return service.get_source_table_status()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
