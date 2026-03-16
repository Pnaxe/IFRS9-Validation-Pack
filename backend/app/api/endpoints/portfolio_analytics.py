"""
Portfolio Analytics & Risk Intelligence API Endpoints
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List
from datetime import date
from app.database import get_db
from app.schemas.portfolio_analytics import (
    TopECLDriver,
    HighRiskSector,
    WatchlistExposure,
    RestructuredBookImpact,
    ConcentrationRisk
)
from app.services.portfolio_analytics_service import PortfolioAnalyticsService

router = APIRouter()

@router.get("/top-ecl-drivers", response_model=List[TopECLDriver])
async def get_top_ecl_drivers(
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """
    Get top ECL drivers (default top 20)
    """
    try:
        service = PortfolioAnalyticsService(db)
        result = service.get_top_ecl_drivers(
            current_period_date=current_period_date,
            current_run_key=current_run_key,
            limit=limit
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/high-risk-sectors", response_model=List[HighRiskSector])
async def get_high_risk_sectors(
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get high-risk sectors analysis
    """
    try:
        service = PortfolioAnalyticsService(db)
        result = service.get_high_risk_sectors(
            current_period_date=current_period_date,
            current_run_key=current_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/watchlist-exposures", response_model=List[WatchlistExposure])
async def get_watchlist_exposures(
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get watchlist exposures
    """
    try:
        service = PortfolioAnalyticsService(db)
        result = service.get_watchlist_exposures(
            current_period_date=current_period_date,
            current_run_key=current_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/restructured-book", response_model=List[RestructuredBookImpact])
async def get_restructured_book_impact(
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get restructured book impact analysis
    """
    try:
        service = PortfolioAnalyticsService(db)
        result = service.get_restructured_book_impact(
            current_period_date=current_period_date,
            current_run_key=current_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/concentration-risk", response_model=List[ConcentrationRisk])
async def get_concentration_risk(
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get concentration risk analysis
    """
    try:
        service = PortfolioAnalyticsService(db)
        result = service.get_concentration_risk(
            current_period_date=current_period_date,
            current_run_key=current_run_key
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/ai-analysis")
async def get_ai_analysis(
    current_period_date: date = Query(...),
    current_run_key: int = Query(...),
    db: Session = Depends(get_db)
):
    """
    Run AI narrative analysis over selected portfolio metrics using Claude API.
    """
    try:
        service = PortfolioAnalyticsService(db)
        return service.get_ai_analysis(
            current_period_date=current_period_date,
            current_run_key=current_run_key
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
