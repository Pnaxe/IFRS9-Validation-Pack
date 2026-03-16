"""
Validation Runs API Endpoints
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List
from datetime import date
from app.database import get_db
from app.schemas.validation_runs import ValidationRunResponse, ValidationRunCreate
from app.services.validation_run_service import ValidationRunService

router = APIRouter()

@router.get("/", response_model=List[ValidationRunResponse])
async def get_validation_runs(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: Session = Depends(get_db)
):
    """
    Get list of validation runs
    """
    try:
        service = ValidationRunService(db)
        result = service.get_validation_runs(skip=skip, limit=limit)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{run_id}", response_model=ValidationRunResponse)
async def get_validation_run(
    run_id: int,
    db: Session = Depends(get_db)
):
    """
    Get specific validation run details
    """
    try:
        service = ValidationRunService(db)
        result = service.get_validation_run(run_id=run_id)
        if not result:
            raise HTTPException(status_code=404, detail="Validation run not found")
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/", response_model=ValidationRunResponse)
async def create_validation_run(
    run_data: ValidationRunCreate,
    db: Session = Depends(get_db)
):
    """
    Create a new validation run
    """
    try:
        service = ValidationRunService(db)
        result = service.create_validation_run(run_data)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{run_id}")
async def delete_validation_run(
    run_id: int,
    db: Session = Depends(get_db)
):
    """
    Delete a validation run
    """
    try:
        service = ValidationRunService(db)
        success = service.delete_validation_run(run_id=run_id)
        if not success:
            raise HTTPException(status_code=404, detail="Validation run not found")
        return {"message": "Validation run deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/context/latest")
async def get_latest_context(
    db: Session = Depends(get_db)
):
    """
    Get latest available run context (fic_mis_date, run_key) from source snapshots.
    """
    try:
        service = ValidationRunService(db)
        result = service.get_latest_context()
        if not result:
            return {"fic_mis_date": None, "run_key": None}
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/context/snapshot-exists")
async def check_snapshot_exists(
    fic_mis_date: date = Query(...),
    run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Check if a selected (fic_mis_date, run_key) snapshot exists in source data.
    """
    try:
        service = ValidationRunService(db)
        return {
            "fic_mis_date": fic_mis_date,
            "run_key": run_key,
            "exists": service.snapshot_exists(fic_mis_date, run_key),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
