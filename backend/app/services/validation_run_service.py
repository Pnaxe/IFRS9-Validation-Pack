"""
Validation Run Service
"""
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import date, datetime
from app.models.validation_models import (
    ValidationRun,
    ValidationStatus,
    ValidationException,
    ECLMovementBridge,
    StageMigrationResult,
    DataQualityScore,
    DimRun,
    FCTReportingLine,
)
from app.schemas.validation_runs import ValidationRunResponse, ValidationRunCreate

class ValidationRunService:
    def __init__(self, db: Session):
        self.db = db
    
    def get_validation_runs(self, skip: int = 0, limit: int = 100) -> List[ValidationRunResponse]:
        """
        Get list of validation runs
        """
        try:
            runs = self.db.query(ValidationRun).order_by(ValidationRun.created_date.desc()).offset(skip).limit(limit).all()
            if not runs:
                # Return empty list if no runs found
                return []
            return [ValidationRunResponse.model_validate(run) for run in runs]
        except Exception as e:
            # Return empty list on error to prevent 500
            return []
    
    def get_validation_run(self, run_id: int) -> Optional[ValidationRunResponse]:
        """
        Get specific validation run
        """
        try:
            run = self.db.query(ValidationRun).filter(ValidationRun.run_id == run_id).first()
            if run:
                return ValidationRunResponse.model_validate(run)
            return None
        except Exception:
            return None
    
    def create_validation_run(self, run_data: ValidationRunCreate) -> ValidationRunResponse:
        """
        Create a new validation run
        """
        try:
            db_run = ValidationRun(**run_data.model_dump())
            self.db.add(db_run)
            self.db.commit()
            self.db.refresh(db_run)
            return ValidationRunResponse.model_validate(db_run)
        except Exception as e:
            self.db.rollback()
            raise

    def delete_validation_run(self, run_id: int) -> bool:
        """
        Delete a validation run and its related records.
        """
        try:
            run = self.db.query(ValidationRun).filter(ValidationRun.run_id == run_id).first()
            if not run:
                return False
            # Delete related records first (FK constraints)
            self.db.query(ValidationException).filter(ValidationException.run_id == run_id).delete()
            self.db.query(ECLMovementBridge).filter(ECLMovementBridge.run_id == run_id).delete()
            self.db.query(StageMigrationResult).filter(StageMigrationResult.run_id == run_id).delete()
            self.db.query(DataQualityScore).filter(DataQualityScore.run_id == run_id).delete()
            self.db.delete(run)
            self.db.commit()
            return True
        except Exception as e:
            self.db.rollback()
            raise

    def get_latest_context(self) -> Optional[dict]:
        """
        Get latest available snapshot context from dim_run, validated in fct_reporting_lines.
        """
        try:
            candidates = (
                self.db.query(DimRun)
                .order_by(DimRun.date.desc(), DimRun.latest_run_skey.desc())
                .limit(200)
                .all()
            )
            for c in candidates:
                exists = (
                    self.db.query(FCTReportingLine.id)
                    .filter(
                        FCTReportingLine.fic_mis_date == c.date,
                        FCTReportingLine.n_run_key == int(c.latest_run_skey),
                    )
                    .first()
                )
                if exists:
                    return {
                        "fic_mis_date": c.date,
                        "run_key": int(c.latest_run_skey),
                    }
            return None
        except Exception:
            return None

    def snapshot_exists(self, fic_mis_date: date, run_key: int) -> bool:
        try:
            row = (
                self.db.query(FCTReportingLine.id)
                .filter(
                    FCTReportingLine.fic_mis_date == fic_mis_date,
                    FCTReportingLine.n_run_key == run_key,
                )
                .first()
            )
            return row is not None
        except Exception:
            return False
