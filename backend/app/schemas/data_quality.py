"""
Data Quality Schemas
"""
from pydantic import BaseModel
from typing import Optional, List
from decimal import Decimal

class DataQualityScorecard(BaseModel):
    portfolio: str
    overall_score: Decimal
    missing_eir: int
    missing_ead: int
    negative_ead: int
    missing_maturity: int
    duplicates: int
    iis_inconsistency: int
    status: str
    
    class Config:
        from_attributes = True

class DataQualityCheckDetail(BaseModel):
    check_id: str
    check_name: str
    sql_logic: str
    severity: str
    current_period: int
    prior_period: int
    trend: str
    
    class Config:
        from_attributes = True


class SourceRuleIssue(BaseModel):
    table_name: str
    rule_id: str
    rule_name: str
    severity: str
    message: str

    account_number: Optional[str] = None

    d_start_date: Optional[str] = None
    d_last_payment_date: Optional[str] = None
    d_maturity_date: Optional[str] = None
    d_next_payment_date: Optional[str] = None
    fic_mis_date: Optional[str] = None

    n_curr_payment_recd: Optional[Decimal] = None
    n_eop_bal: Optional[Decimal] = None
    v_repayment_type: Optional[str] = None
    n_interest_freq: Optional[Decimal] = None
    v_interest_freq_unit: Optional[str] = None

    class Config:
        from_attributes = True


class SourceTableBreakdownRow(BaseModel):
    key: str
    row_count: int


class SourceTableSummary(BaseModel):
    table_name: str
    fic_mis_date: str
    row_count: int
    product_column: Optional[str] = None
    by_product: List[SourceTableBreakdownRow] = []


class SourceRulesReport(BaseModel):
    fic_mis_date: str
    total_rows: int
    table_summaries: List[SourceTableSummary]
    product_code_table: Optional[str] = None
    product_code_column: Optional[str] = None
    product_codes: List[SourceTableBreakdownRow] = []
    issues: List[SourceRuleIssue]
