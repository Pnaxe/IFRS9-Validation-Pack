"""
ECL Movement Bridge API Endpoints
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List
from datetime import date
from app.database import get_db
from app.schemas.ecl_movement import ECLMovementBridgeResponse, ECLMovementComponent
from app.services.ecl_movement_service import ECLMovementService

router = APIRouter()

@router.get("/bridge", response_model=List[ECLMovementBridgeResponse])
async def get_ecl_movement_bridge(
    current_period_date: date = Query(..., description="Current period date"),
    prior_period_date: Optional[date] = Query(None, description="Prior period date"),
    current_run_key: int = Query(..., description="Current run key"),
    prior_run_key: Optional[int] = Query(None, description="Prior run key"),
    file_id: Optional[int] = Query(None, description="Data file ID (uploaded ECL data) to use as source"),
    db: Session = Depends(get_db)
):
    """
    Get ECL Movement Bridge showing Opening ECL → Closing ECL movement
    """
    try:
        service = ECLMovementService(db)
        result = service.calculate_movement_bridge(
            current_period_date=current_period_date,
            prior_period_date=prior_period_date,
            current_run_key=current_run_key,
            prior_run_key=prior_run_key,
            file_id=file_id
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/components")
async def get_movement_components(
    current_period_date: date = Query(...),
    prior_period_date: Optional[date] = Query(None),
    current_run_key: int = Query(...),
    prior_run_key: Optional[int] = Query(None),
    file_id: Optional[int] = Query(None, description="Data file ID to use as source"),
    db: Session = Depends(get_db)
):
    """
    Get detailed movement components breakdown
    """
    try:
        service = ECLMovementService(db)
        components = service.get_movement_components(
            current_period_date=current_period_date,
            prior_period_date=prior_period_date,
            current_run_key=current_run_key,
            prior_run_key=prior_run_key,
            file_id=file_id
        )
        return components
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
