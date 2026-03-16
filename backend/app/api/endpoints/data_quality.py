"""
Data Quality & Completeness Dashboard API Endpoints
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List
from datetime import date
from app.database import get_db
from app.schemas.data_quality import DataQualityScorecard, DataQualityCheckDetail, SourceRuleIssue, SourceRulesReport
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


@router.get("/source-rules", response_model=List[SourceRuleIssue])
async def run_source_rules(
    fic_mis_date: date = Query(..., description="FIC MIS date to filter staging source tables"),
    limit_per_rule: int = Query(200, ge=1, le=2000),
    db: Session = Depends(get_db),
):
    """
    Run source-table business rules (date/payment consistency) on stg_* tables for a given date.
    Returns row-level breaches (limited per rule per table).
    """
    try:
        service = DataQualityService(db)
        return service.run_source_rules(fic_mis_date=fic_mis_date, limit_per_rule=limit_per_rule)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/source-dates", response_model=List[str])
async def get_source_dates(
    limit: int = Query(200, ge=1, le=2000),
    db: Session = Depends(get_db),
):
    """
    Get available FIC MIS dates that exist in staging source tables (stg_*).
    """
    try:
        service = DataQualityService(db)
        return service.get_available_source_dates(limit=limit)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/source-rules-report", response_model=SourceRulesReport)
async def get_source_rules_report(
    fic_mis_date: date = Query(..., description="FIC MIS date to filter staging source tables"),
    limit_per_rule: int = Query(200, ge=1, le=2000),
    top_n: int = Query(20, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """
    Always-return report: table row counts + breakdowns + rule issues.
    Use this when you want volume metrics even if there are no issues.
    """
    try:
        service = DataQualityService(db)
        return service.get_source_rules_report(
            fic_mis_date=fic_mis_date, limit_per_rule=limit_per_rule, top_n=top_n
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
