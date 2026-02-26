"""
Data Quality & Completeness Dashboard API Endpoints
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List
from datetime import date
from app.database import get_db
from app.schemas.data_quality import DataQualityScorecard, DataQualityCheckDetail
from app.services.data_quality_service import DataQualityService

router = APIRouter()

@router.get("/scorecard", response_model=List[DataQualityScorecard])
async def get_data_quality_scorecard(
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get data quality scorecard by portfolio
    """
    try:
        service = DataQualityService(db)
        result = service.get_scorecard(
            current_period_date=current_period_date,
            current_run_key=current_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/checks", response_model=List[DataQualityCheckDetail])
async def get_data_quality_checks(
    current_period_date: date = Query(...),
    prior_period_date: date = Query(...),
    current_run_key: int = Query(...),
    prior_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get detailed data quality checks with trends
    """
    try:
        service = DataQualityService(db)
        result = service.get_quality_checks(
            current_period_date=current_period_date,
            prior_period_date=prior_period_date,
            current_run_key=current_run_key,
            prior_run_key=prior_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/exceptions/{check_id}")
async def get_data_quality_exceptions(
    check_id: str,
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get account-level exceptions for a specific data quality check
    """
    try:
        service = DataQualityService(db)
        result = service.get_exceptions_for_check(
            check_id=check_id,
            current_period_date=current_period_date,
            current_run_key=current_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
