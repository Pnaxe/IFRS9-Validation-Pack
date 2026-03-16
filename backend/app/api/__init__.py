from fastapi import APIRouter
from app.api.endpoints import (
    ecl_movement,
    stage_migration,
    data_quality,
    parameter_validation,
    portfolio_analytics,
    gl_reconciliation,
    overlay_governance,
    ecl_analysis,
    validation_runs,
    data_management
)

api_router = APIRouter()

api_router.include_router(ecl_movement.router, prefix="/ecl-movement", tags=["ECL Movement Bridge"])
api_router.include_router(stage_migration.router, prefix="/stage-migration", tags=["Stage Migration"])
api_router.include_router(data_quality.router, prefix="/data-quality", tags=["Data Quality"])
api_router.include_router(parameter_validation.router, prefix="/parameter-validation", tags=["Parameter Validation"])
api_router.include_router(portfolio_analytics.router, prefix="/portfolio-analytics", tags=["Portfolio Analytics"])
api_router.include_router(gl_reconciliation.router, prefix="/gl-reconciliation", tags=["GL Reconciliation"])
api_router.include_router(overlay_governance.router, prefix="/overlay-governance", tags=["Overlay Governance"])
api_router.include_router(ecl_analysis.router, prefix="/ecl-analysis", tags=["ECL Analysis"])
api_router.include_router(validation_runs.router, prefix="/validation-runs", tags=["Validation Runs"])
api_router.include_router(data_management.router, prefix="/data-management", tags=["Data Management"])
