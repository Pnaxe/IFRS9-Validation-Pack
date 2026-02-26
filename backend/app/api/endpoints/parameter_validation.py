"""
Parameter Reasonability Testing API Endpoints
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List
from datetime import date
from app.database import get_db
from app.schemas.parameter_validation import (
    PDValidationSummary,
    LGDValidationSummary,
    EADValidationSummary,
    PDSegmentHeatmap
)
from app.services.parameter_validation_service import ParameterValidationService

router = APIRouter()

@router.get("/pd-summary", response_model=List[PDValidationSummary])
async def get_pd_validation_summary(
    current_period_date: date = Query(...),
    prior_period_date: Optional[date] = Query(None),
    current_run_key: int = Query(...),
    prior_run_key: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Get PD validation summary by portfolio
    """
    try:
        service = ParameterValidationService(db)
        result = service.get_pd_validation_summary(
            current_period_date=current_period_date,
            prior_period_date=prior_period_date,
            current_run_key=current_run_key,
            prior_run_key=prior_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/pd-heatmap", response_model=List[PDSegmentHeatmap])
async def get_pd_heatmap(
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get PD by segment heatmap
    """
    try:
        service = ParameterValidationService(db)
        result = service.get_pd_heatmap(
            current_period_date=current_period_date,
            current_run_key=current_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/lgd-summary", response_model=List[LGDValidationSummary])
async def get_lgd_validation_summary(
    current_period_date: date = Query(...),
    prior_period_date: Optional[date] = Query(None),
    current_run_key: int = Query(...),
    prior_run_key: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Get LGD validation summary by portfolio
    """
    try:
        service = ParameterValidationService(db)
        result = service.get_lgd_validation_summary(
            current_period_date=current_period_date,
            prior_period_date=prior_period_date,
            current_run_key=current_run_key,
            prior_run_key=prior_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/ead-summary", response_model=List[EADValidationSummary])
async def get_ead_validation_summary(
    current_period_date: date = Query(...),
    prior_period_date: Optional[date] = Query(None),
    current_run_key: int = Query(...),
    prior_run_key: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Get EAD validation summary by portfolio
    """
    try:
        service = ParameterValidationService(db)
        result = service.get_ead_validation_summary(
            current_period_date=current_period_date,
            prior_period_date=prior_period_date,
            current_run_key=current_run_key,
            prior_run_key=prior_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
