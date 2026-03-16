"""
SQLAlchemy models for IFRS9 Validation Pack
"""
from sqlalchemy import Column, Integer, String, Date, DateTime, Text, ForeignKey, Enum, Numeric
from sqlalchemy.orm import relationship
from decimal import Decimal
from app.database import Base
from datetime import datetime
import enum

class ValidationStatus(str, enum.Enum):
    PASS = "Pass"
    WARNING = "Warning"
    FAIL = "Fail"

class ExceptionSeverity(str, enum.Enum):
    CRITICAL = "Critical"
    HIGH = "High"
    MEDIUM = "Medium"
    LOW = "Low"

class ExceptionStatus(str, enum.Enum):
    OPEN = "Open"
    RESOLVED = "Resolved"
    ACCEPTED = "Accepted"

class OverlayDirection(str, enum.Enum):
    INCREASE = "Increase"
    DECREASE = "Decrease"

class ApprovalStatus(str, enum.Enum):
    APPROVED = "Approved"
    PENDING = "Pending"
    REJECTED = "Rejected"

class ValidationRun(Base):
    """Validation run log"""
    __tablename__ = "validation_runs"
    
    run_id = Column(Integer, primary_key=True, index=True)
    run_date = Column(Date, nullable=False)
    fic_mis_date = Column(Date, nullable=False)
    run_key = Column(Integer, nullable=False)
    validation_status = Column(Enum(ValidationStatus), nullable=False)
    total_exceptions = Column(Integer, default=0)
    created_by = Column(String(100))
    created_date = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    exceptions = relationship("ValidationException", back_populates="validation_run")
    ecl_movements = relationship("ECLMovementBridge", back_populates="validation_run")
    stage_migrations = relationship("StageMigrationResult", back_populates="validation_run")
    data_quality_scores = relationship("DataQualityScore", back_populates="validation_run")

class ValidationException(Base):
    """Exception log"""
    __tablename__ = "validation_exceptions"
    
    exception_id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("validation_runs.run_id"), nullable=False)
    exception_type = Column(String(50), nullable=False)  # 'DQ001', 'RF001', etc.
    exception_severity = Column(Enum(ExceptionSeverity), nullable=False)
    account_number = Column(String(50))
    portfolio_name = Column(String(100))
    exception_description = Column(Text)
    exception_value = Column(Numeric(18, 2))
    status = Column(Enum(ExceptionStatus), default=ExceptionStatus.OPEN)
    resolved_by = Column(String(100))
    resolved_date = Column(Date)
    resolution_notes = Column(Text)
    
    # Relationships
    validation_run = relationship("ValidationRun", back_populates="exceptions")

class ECLMovementBridge(Base):
    """ECL Movement Bridge Results"""
    __tablename__ = "ecl_movement_bridge"
    
    bridge_id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("validation_runs.run_id"), nullable=False)
    component_name = Column(String(100), nullable=False)
    component_value = Column(Numeric(18, 2))
    prior_period_value = Column(Numeric(18, 2))
    variance = Column(Numeric(18, 2))
    variance_pct = Column(Numeric(5, 2))
    notes = Column(Text)
    
    # Relationships
    validation_run = relationship("ValidationRun", back_populates="ecl_movements")

class StageMigrationResult(Base):
    """Stage Migration Results"""
    __tablename__ = "stage_migration_results"
    
    migration_id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("validation_runs.run_id"), nullable=False)
    from_stage = Column(Integer)
    to_stage = Column(Integer)
    account_count = Column(Integer)
    total_ead = Column(Numeric(18, 2))
    ecl_impact = Column(Numeric(18, 2))
    portfolio_name = Column(String(100))
    
    # Relationships
    validation_run = relationship("ValidationRun", back_populates="stage_migrations")

class DataQualityScore(Base):
    """Data Quality Scores"""
    __tablename__ = "data_quality_scores"
    
    score_id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("validation_runs.run_id"), nullable=False)
    portfolio_name = Column(String(100), nullable=False)
    overall_score = Column(Numeric(5, 2))
    missing_eir = Column(Integer, default=0)
    missing_ead = Column(Integer, default=0)
    negative_ead = Column(Integer, default=0)
    missing_maturity = Column(Integer, default=0)
    duplicates = Column(Integer, default=0)
    iis_inconsistency = Column(Integer, default=0)
    missing_pd = Column(Integer, default=0)
    missing_lgd = Column(Integer, default=0)
    missing_stage = Column(Integer, default=0)
    ecl_calc_error = Column(Integer, default=0)
    
    # Relationships
    validation_run = relationship("ValidationRun", back_populates="data_quality_scores")

class ParameterValidation(Base):
    """Parameter Reasonability Testing Results"""
    __tablename__ = "parameter_validation"
    
    validation_id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("validation_runs.run_id"), nullable=False)
    portfolio_name = Column(String(100), nullable=False)
    parameter_type = Column(String(20), nullable=False)  # 'PD', 'LGD', 'EAD'
    current_avg_value = Column(Numeric(10, 4))
    prior_avg_value = Column(Numeric(10, 4))
    change_pct = Column(Numeric(5, 2))
    observed_value = Column(Numeric(10, 4))
    validation_status = Column(Enum(ValidationStatus))
    notes = Column(Text)

class PortfolioAnalytics(Base):
    """Portfolio Analytics Results"""
    __tablename__ = "portfolio_analytics"
    
    analytics_id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("validation_runs.run_id"), nullable=False)
    account_number = Column(String(50))
    customer_name = Column(String(200))
    portfolio_name = Column(String(100))
    stage = Column(Integer)
    ead = Column(Numeric(18, 2))
    ecl = Column(Numeric(18, 2))
    ecl_pct_of_total = Column(Numeric(5, 2))
    reason = Column(String(100))
    rank = Column(Integer)

class GLReconciliation(Base):
    """GL Reconciliation Results"""
    __tablename__ = "gl_reconciliation"
    
    reconciliation_id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("validation_runs.run_id"), nullable=False)
    portfolio_name = Column(String(100), nullable=False)
    model_ecl = Column(Numeric(18, 2))
    gl_ecl = Column(Numeric(18, 2))
    variance = Column(Numeric(18, 2))
    variance_pct = Column(Numeric(5, 2))
    reconciliation_status = Column(Enum(ValidationStatus))
    notes = Column(Text)

class Overlay(Base):
    """Overlay Master Table"""
    __tablename__ = "ifrs9_overlays"
    
    overlay_id = Column(String(20), primary_key=True)
    overlay_name = Column(String(200), nullable=False)
    business_rationale = Column(Text)
    portfolio_affected = Column(String(200))
    overlay_type = Column(String(50))  # 'PD', 'LGD', 'EAD', 'ECL'
    overlay_direction = Column(Enum(OverlayDirection))
    approval_status = Column(Enum(ApprovalStatus))
    approved_by = Column(String(100))
    approval_date = Column(Date)
    effective_from = Column(Date)
    effective_to = Column(Date)
    documentation_link = Column(String(500))
    created_date = Column(DateTime, default=datetime.utcnow)
    updated_date = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    applications = relationship("OverlayApplication", back_populates="overlay")

class OverlayApplication(Base):
    """Overlay Application Table"""
    __tablename__ = "ifrs9_overlay_applications"
    
    overlay_app_id = Column(Integer, primary_key=True, index=True)
    overlay_id = Column(String(20), ForeignKey("ifrs9_overlays.overlay_id"), nullable=False)
    account_number = Column(String(50), nullable=False)
    fic_mis_date = Column(Date, nullable=False)
    overlay_amount = Column(Numeric(18, 2))
    overlay_percentage = Column(Numeric(5, 2))
    
    # Relationships
    overlay = relationship("Overlay", back_populates="applications")

class DataFile(Base):
    """Data File Management Table"""
    __tablename__ = "data_files"
    
    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    file_type = Column(String(50), nullable=False)
    file_size = Column(Integer, nullable=False)
    file_path = Column(String(500), nullable=False)
    status = Column(String(20), default="uploaded")  # uploaded, processing, completed, failed
    uploaded_at = Column(DateTime, default=datetime.utcnow)
    processed_at = Column(DateTime, nullable=True)
    download_url = Column(String(500), nullable=True)


class FCTReportingLine(Base):
    """Primary IFRS9 source fact table."""
    __tablename__ = "fct_reporting_lines"

    id = Column(Integer, primary_key=True, index=True)
    n_run_key = Column(Integer, nullable=False, index=True)
    fic_mis_date = Column(Date, nullable=False, index=True)
    n_account_number = Column(String(50), nullable=False, index=True)
    n_partner_name = Column(String(255))
    n_prod_segment = Column(String(255))
    n_prod_name = Column(String(50))
    n_curr_ifrs_stage_skey = Column(Integer, index=True)
    n_prev_ifrs_stage_skey = Column(Integer)
    n_stage_descr = Column(String(50))
    n_delinquent_days = Column(Integer)
    v_ccy_code = Column(String(3))
    n_in_cooling_period_flag = Column(Integer, nullable=False, default=0)
    n_curr_interest_rate = Column(Numeric(11, 6))
    n_effective_interest_rate = Column(Numeric(15, 11))
    d_maturity_date = Column(Date)
    n_exposure_at_default_ncy = Column(Numeric(22, 3))
    n_exposure_at_default_rcy = Column(Numeric(22, 3))
    n_carrying_amount_ncy = Column(Numeric(22, 3))
    n_carrying_amount_rcy = Column(Numeric(22, 3))
    n_lifetime_ecl_ncy = Column(Numeric(22, 3))
    n_lifetime_ecl_rcy = Column(Numeric(22, 3))
    n_12m_ecl_ncy = Column(Numeric(22, 3))
    n_12m_ecl_rcy = Column(Numeric(22, 3))
    n_lgd_percent = Column(Numeric(15, 11))
    n_pd_percent = Column(Numeric(15, 4))
    n_twelve_months_pd = Column(Numeric(15, 11))
    n_write_off_amount = Column(Numeric(22, 3))
    n_collateral_amount = Column(Numeric(22, 3))


class DimRun(Base):
    """Run dimension table used to source valid run keys."""
    __tablename__ = "dim_run"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, nullable=False, index=True)
    latest_run_skey = Column(Integer, nullable=False, index=True)
