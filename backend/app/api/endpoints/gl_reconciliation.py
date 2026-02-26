"""
GL & Finance Reconciliation API Endpoints
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List
from datetime import date
from app.database import get_db
from app.schemas.gl_reconciliation import (
    ECLReconciliation,
    IISAlignment,
    WriteOffMovement
)
from app.services.gl_reconciliation_service import GLReconciliationService

router = APIRouter()

@router.get("/ecl-reconciliation", response_model=List[ECLReconciliation])
async def get_ecl_reconciliation(
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get ECL vs GL reconciliation by portfolio
    """
    try:
        service = GLReconciliationService(db)
        result = service.get_ecl_reconciliation(
            current_period_date=current_period_date,
            current_run_key=current_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/iis-alignment", response_model=List[IISAlignment])
async def get_iis_alignment(
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get Interest in Suspense alignment between model and GL
    """
    try:
        service = GLReconciliationService(db)
        result = service.get_iis_alignment(
            current_period_date=current_period_date,
            current_run_key=current_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/writeoff-movement", response_model=List[WriteOffMovement])
async def get_writeoff_movement(
    current_period_date: date = Query(...),
    prior_period_date: date = Query(...),
    current_run_key: int = Query(...),
    prior_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get write-off movement check
    """
    try:
        service = GLReconciliationService(db)
        result = service.get_writeoff_movement(
            current_period_date=current_period_date,
            prior_period_date=prior_period_date,
            current_run_key=current_run_key,
            prior_run_key=prior_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
