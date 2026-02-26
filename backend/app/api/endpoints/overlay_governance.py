"""
Overlay Governance API Endpoints
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from datetime import date
from typing import Optional, List
from app.database import get_db
from app.schemas.overlay_governance import (
    OverlaySummary,
    OverlayDetail,
    OverlayDirectionalConsistency
)
from app.services.overlay_governance_service import OverlayGovernanceService

router = APIRouter()

@router.get("/summary", response_model=List[OverlaySummary])
async def get_overlay_summary(
    current_period_date: date = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get overlay summary with business rationale and ECL impact
    """
    try:
        service = OverlayGovernanceService(db)
        result = service.get_overlay_summary(
            current_period_date=current_period_date
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/detail/{overlay_id}", response_model=OverlayDetail)
async def get_overlay_detail(
    overlay_id: str,
    current_period_date: date = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get detailed overlay information
    """
    try:
        service = OverlayGovernanceService(db)
        result = service.get_overlay_detail(
            overlay_id=overlay_id,
            current_period_date=current_period_date
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/directional-consistency", response_model=List[OverlayDirectionalConsistency])
async def get_directional_consistency(
    current_period_date: date = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get overlay directional consistency check
    """
    try:
        service = OverlayGovernanceService(db)
        result = service.get_directional_consistency(
            current_period_date=current_period_date
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/create")
async def create_overlay(
    overlay_data: dict,
    db: Session = Depends(get_db)
):
    """
    Create a new overlay (requires authentication in production)
    """
    try:
        service = OverlayGovernanceService(db)
        result = service.create_overlay(overlay_data)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
