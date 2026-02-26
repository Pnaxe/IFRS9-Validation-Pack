"""
Stage Migration Analysis API Endpoints
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List
from datetime import date
from app.database import get_db
from app.schemas.stage_migration import (
    StageMigrationSummary,
    StageMigrationByPortfolio,
    RedFlagException
)
from app.services.stage_migration_service import StageMigrationService

router = APIRouter()

@router.get("/summary", response_model=List[StageMigrationSummary])
async def get_stage_migration_summary(
    current_period_date: date = Query(...),
    prior_period_date: Optional[date] = Query(None),
    current_run_key: int = Query(...),
    prior_run_key: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Get stage migration summary table
    """
    try:
        service = StageMigrationService(db)
        result = service.get_migration_summary(
            current_period_date=current_period_date,
            prior_period_date=prior_period_date,
            current_run_key=current_run_key,
            prior_run_key=prior_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/by-portfolio", response_model=List[StageMigrationByPortfolio])
async def get_migration_by_portfolio(
    current_period_date: date = Query(...),
    prior_period_date: Optional[date] = Query(None),
    current_run_key: int = Query(...),
    prior_run_key: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Get stage migration breakdown by portfolio
    """
    try:
        service = StageMigrationService(db)
        result = service.get_migration_by_portfolio(
            current_period_date=current_period_date,
            prior_period_date=prior_period_date,
            current_run_key=current_run_key,
            prior_run_key=prior_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/red-flags", response_model=List[RedFlagException])
async def get_red_flag_exceptions(
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get red flag exceptions for stage migration
    """
    try:
        service = StageMigrationService(db)
        result = service.get_red_flag_exceptions(
            current_period_date=current_period_date,
            current_run_key=current_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
