"""
ECL Analysis API Endpoints
"""
from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.schemas.ecl_analysis import ECLAnalysisResponse, DimRunECL
from app.services.ecl_analysis_service import ECLAnalysisService

router = APIRouter()


@router.get("/report", response_model=ECLAnalysisResponse)
async def get_ecl_analysis_report(
    fic_mis_date: date = Query(..., description="Current FIC MIS Date"),
    run_key: int = Query(..., description="Current Run Key"),
    prior_fic_mis_date: Optional[date] = Query(None, description="Prior FIC MIS Date for movement"),
    prior_run_key: Optional[int] = Query(None, description="Prior Run Key for movement"),
    db: Session = Depends(get_db),
):
    try:
        service = ECLAnalysisService(db)
        return service.get_analysis(
            fic_mis_date=fic_mis_date,
            run_key=run_key,
            prior_fic_mis_date=prior_fic_mis_date,
            prior_run_key=prior_run_key,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/ai-analysis")
async def get_ecl_ai_analysis(
    fic_mis_date: date = Query(..., description="Current FIC MIS Date"),
    run_key: int = Query(..., description="Current Run Key"),
    user_message: Optional[str] = Query(None, description="Optional chat/user prompt"),
    db: Session = Depends(get_db),
):
    try:
        service = ECLAnalysisService(db)
        return service.get_ai_analysis(
            fic_mis_date=fic_mis_date,
            run_key=run_key,
            user_message=user_message,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/dim-runs", response_model=list[DimRunECL])
async def get_dim_run_ecls(
    limit: int = Query(200, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """
    List recent DimRun ECL snapshots (date, run key, status).
    """
    try:
        service = ECLAnalysisService(db)
        return service.list_dim_run_ecls(limit=limit)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
