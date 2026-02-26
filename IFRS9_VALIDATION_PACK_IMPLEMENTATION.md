# IFRS 9 Validation Pack - Implementation Specification

## 📋 Executive Summary

This document defines the implementation requirements for the **IFRS 9 Validation Pack System** - a comprehensive validation and reporting framework that addresses the needs of Risk, Finance, Audit, and Executive stakeholders.

### Stakeholder Objectives

| Stakeholder | Primary Question | Validation Focus |
|------------|------------------|------------------|
| **Risk** | Is the model behaving correctly? | Model performance, parameter stability, stage migration logic |
| **Finance** | Can we post these numbers? | GL reconciliation, ECL accuracy, accounting compliance |
| **Audit** | Can we defend this? | Data quality, documentation, governance, traceability |
| **EXCO/Board** | What changed and why? | Executive summaries, movement bridges, key drivers |

---

## 🏗️ System Architecture Overview

### Core Components

```
IFRS 9 Validation Pack System
├── 1. Executive ECL Movement Bridge
├── 2. Stage Migration Analysis Engine
├── 3. Data Quality & Completeness Dashboard
├── 4. Parameter Reasonability Testing Module
├── 5. Portfolio Analytics & Risk Intelligence
├── 6. GL & Finance Reconciliation Module
└── 7. Overlay Governance & Documentation
```

### Data Sources

| Source | Purpose | Key Tables |
|--------|---------|------------|
| `fct_reporting_lines` | Primary ECL calculation results | All ECL metrics, stages, exposures |
| `fct_stage_determination` | Stage assignment logic | Stage migration history |
| `fsi_pd_interpolated` | PD parameters | PD values by term structure |
| GL System | Finance reconciliation | Posted ECL balances |
| Historical Data | Trend analysis | Prior period comparisons |

---

## 1️⃣ Executive ECL Movement Bridge

### Purpose
**The First Page** - Explains Opening ECL → Closing ECL movement in terms that auditors and EXCO understand.

### Required Output Table

| Component | Current Period | Prior Period | Variance | Variance % | Notes |
|-----------|---------------|--------------|----------|------------|-------|
| **Opening ECL** | [Amount] | [Amount] | [Amount] | [%] | From prior period closing |
| **Stage Migration Impact** | | | | | |
| ├─ Stage 1 → Stage 2 | [Amount] | [Amount] | [Amount] | [%] | ECL increase from upgrades |
| ├─ Stage 2 → Stage 3 | [Amount] | [Amount] | [Amount] | [%] | ECL increase from downgrades |
| ├─ Stage 3 → Stage 2 (Cures) | [Amount] | [Amount] | [Amount] | [%] | ECL decrease from cures |
| ├─ Stage 2 → Stage 1 (Cures) | [Amount] | [Amount] | [Amount] | [%] | ECL decrease from cures |
| **Net Stage Migration** | [Amount] | [Amount] | [Amount] | [%] | Sum of above |
| **New Business** | [Amount] | [Amount] | [Amount] | [%] | New loans originated |
| **Derecognition / Write-offs** | [Amount] | [Amount] | [Amount] | [%] | Loans written off/closed |
| **Model Parameter Changes** | | | | | |
| ├─ PD Changes | [Amount] | [Amount] | [Amount] | [%] | Impact of PD updates |
| ├─ LGD Changes | [Amount] | [Amount] | [Amount] | [%] | Impact of LGD updates |
| ├─ EAD Changes | [Amount] | [Amount] | [Amount] | [%] | Impact of EAD/CCF changes |
| **Macroeconomic Updates** | [Amount] | [Amount] | [Amount] | [%] | Scenario impact |
| **Overlays** | | | | | |
| ├─ Management Overlay 1 | [Amount] | [Amount] | [Amount] | [%] | [Description] |
| ├─ Management Overlay 2 | [Amount] | [Amount] | [Amount] | [%] | [Description] |
| **Other Movements** | [Amount] | [Amount] | [Amount] | [%] | Exchange rate, etc. |
| **Closing ECL** | [Amount] | [Amount] | [Amount] | [%] | Final ECL balance |

### Implementation Requirements

#### SQL Query Structure
```sql
-- ECL Movement Bridge Calculation
WITH opening_ecl AS (
    SELECT 
        SUM(n_lifetime_ecl_ncy) AS opening_ecl
    FROM fct_reporting_lines
    WHERE fic_mis_date = @prior_period_date
        AND n_run_key = @prior_run_key
),
closing_ecl AS (
    SELECT 
        SUM(n_lifetime_ecl_ncy) AS closing_ecl
    FROM fct_reporting_lines
    WHERE fic_mis_date = @current_period_date
        AND n_run_key = @current_run_key
),
stage_migration AS (
    -- Stage 1 → 2
    SELECT 
        'Stage 1 to 2' AS migration_type,
        SUM(n_lifetime_ecl_ncy) - SUM(prior_ecl) AS impact
    FROM fct_reporting_lines curr
    LEFT JOIN fct_reporting_lines prior 
        ON curr.v_account_number = prior.v_account_number
    WHERE curr.n_curr_ifrs_stage_skey = 2
        AND prior.n_curr_ifrs_stage_skey = 1
    -- Similar for other migrations
)
-- Combine all components
```

#### Business Rules
- **Opening ECL**: Must match prior period closing ECL (reconciliation check)
- **Stage Migration**: Calculate ECL difference before/after stage change
- **New Business**: Accounts with first appearance in current period
- **Derecognition**: Accounts present in prior period but not current
- **Parameter Changes**: Compare ECL using old vs new parameters (requires parameter history)

### Display Format
- **Primary View**: Summary table (above)
- **Drill-down**: Clickable rows expand to show account-level detail
- **Visualization**: Waterfall chart showing ECL movement

---

## 2️⃣ Stage Migration Analysis

### Purpose
Track and validate stage movements, identify anomalies, and ensure stage assignment logic is working correctly.

### Required Output Tables

#### Table 2.1: Stage Migration Summary

| From Stage | To Stage | Count | Exposure (EAD) | ECL Impact | % of Portfolio | Red Flags |
|------------|----------|-------|----------------|------------|----------------|-----------|
| Stage 1 | Stage 2 | [Count] | [Amount] | [Amount] | [%] | ⚠️ if > 20% |
| Stage 1 | Stage 3 | [Count] | [Amount] | [Amount] | [%] | ⚠️ if > 5% |
| Stage 2 | Stage 3 | [Count] | [Amount] | [Amount] | [%] | ⚠️ if > 30% |
| Stage 3 | Stage 2 | [Count] | [Amount] | [Amount] | [%] | ⚠️ if > 15% |
| Stage 2 | Stage 1 | [Count] | [Amount] | [Amount] | [%] | ⚠️ if > 10% |
| **Net Migration** | | [Count] | [Amount] | [Amount] | [%] | |

#### Table 2.2: Stage Migration by Portfolio

| Portfolio | Stage 1 → 2 | Stage 2 → 3 | Stage 3 → 2 | Stage 2 → 1 | Net Movement | ECL Impact |
|-----------|-------------|-------------|-------------|-------------|--------------|------------|
| Retail | [Count] | [Count] | [Count] | [Count] | [Count] | [Amount] |
| Corporate | [Count] | [Count] | [Count] | [Count] | [Count] | [Amount] |
| SME | [Count] | [Count] | [Count] | [Count] | [Count] | [Amount] |
| SSB | [Count] | [Count] | [Count] | [Count] | [Count] | [Amount] |
| Pension | [Count] | [Count] | [Count] | [Count] | [Count] | [Amount] |

#### Table 2.3: Red Flag Exceptions

| Exception Type | Count | Exposure | Description | Action Required |
|----------------|-------|----------|-------------|-----------------|
| Stage 3 with Zero Balance | [Count] | [Amount] | Accounts in Stage 3 but EAD = 0 | Review write-off logic |
| Closed Accounts in ECL | [Count] | [Amount] | Accounts closed but still showing ECL | Verify derecognition |
| Sudden SICR Spike | [Count] | [Amount] | >50% increase in SICR indicators | Review SICR triggers |
| Abnormal Curing Rate | [Count] | [Amount] | Curing rate > 20% in Stage 3 | Validate cure criteria |
| Missing Stage Assignment | [Count] | [Amount] | Accounts with NULL stage | Data quality issue |

### Implementation Requirements

#### Red Flag Detection Logic

```sql
-- Red Flag: Stage 3 with Zero Balance
SELECT 
    v_account_number,
    n_curr_ifrs_stage_skey,
    n_exposure_at_default_ncy,
    n_lifetime_ecl_ncy
FROM fct_reporting_lines
WHERE n_curr_ifrs_stage_skey = 3
    AND (n_exposure_at_default_ncy = 0 OR n_exposure_at_default_ncy IS NULL)
    AND fic_mis_date = @current_period_date;

-- Red Flag: Closed Accounts Still in ECL
SELECT 
    v_account_number,
    v_account_status,
    n_lifetime_ecl_ncy
FROM fct_reporting_lines
WHERE v_account_status IN ('CLOSED', 'WRITTEN_OFF')
    AND n_lifetime_ecl_ncy > 0
    AND fic_mis_date = @current_period_date;

-- Red Flag: Sudden SICR Spike
WITH sicr_trend AS (
    SELECT 
        v_account_number,
        fic_mis_date,
        n_sicr_indicator,
        LAG(n_sicr_indicator) OVER (PARTITION BY v_account_number ORDER BY fic_mis_date) AS prior_sicr
    FROM fct_reporting_lines
    WHERE fic_mis_date BETWEEN @prior_period_date AND @current_period_date
)
SELECT 
    v_account_number,
    n_sicr_indicator,
    prior_sicr,
    ((n_sicr_indicator - prior_sicr) / NULLIF(prior_sicr, 0)) * 100 AS sicr_increase_pct
FROM sicr_trend
WHERE ((n_sicr_indicator - prior_sicr) / NULLIF(prior_sicr, 0)) * 100 > 50;
```

#### Stage Migration Calculation

```sql
-- Stage Migration Tracking
WITH current_stage AS (
    SELECT 
        v_account_number,
        n_curr_ifrs_stage_skey AS current_stage,
        n_exposure_at_default_ncy AS current_ead,
        n_lifetime_ecl_ncy AS current_ecl
    FROM fct_reporting_lines
    WHERE fic_mis_date = @current_period_date
        AND n_run_key = @current_run_key
),
prior_stage AS (
    SELECT 
        v_account_number,
        n_curr_ifrs_stage_skey AS prior_stage,
        n_exposure_at_default_ncy AS prior_ead,
        n_lifetime_ecl_ncy AS prior_ecl
    FROM fct_reporting_lines
    WHERE fic_mis_date = @prior_period_date
        AND n_run_key = @prior_run_key
)
SELECT 
    CASE 
        WHEN prior_stage.prior_stage = 1 AND current_stage.current_stage = 2 THEN 'Stage 1 → 2'
        WHEN prior_stage.prior_stage = 2 AND current_stage.current_stage = 3 THEN 'Stage 2 → 3'
        WHEN prior_stage.prior_stage = 3 AND current_stage.current_stage = 2 THEN 'Stage 3 → 2'
        WHEN prior_stage.prior_stage = 2 AND current_stage.current_stage = 1 THEN 'Stage 2 → 1'
        ELSE 'No Migration'
    END AS migration_type,
    COUNT(*) AS account_count,
    SUM(current_stage.current_ead) AS total_ead,
    SUM(current_stage.current_ecl - prior_stage.prior_ecl) AS ecl_impact
FROM current_stage
INNER JOIN prior_stage ON current_stage.v_account_number = prior_stage.v_account_number
WHERE prior_stage.prior_stage != current_stage.current_stage
GROUP BY migration_type;
```

### Display Format
- **Summary Dashboard**: High-level migration metrics with traffic light indicators
- **Detailed Table**: Expandable rows showing account-level migration details
- **Trend Chart**: 12-month stage migration trend

---

## 3️⃣ Data Quality & Completeness Dashboard

### Purpose
Identify data quality issues that lead to audit findings. Provide data quality score per portfolio.

### Required Output Tables

#### Table 3.1: Data Quality Scorecard

| Portfolio | Overall Score | Missing EIR | Missing EAD | Negative EAD | Missing Maturity | Duplicates | Interest Suspense Issues | Status |
|-----------|---------------|-------------|-------------|--------------|------------------|------------|-------------------------|--------|
| Retail | 95% | 2 | 0 | 0 | 5 | 0 | 1 | ✅ Pass |
| Corporate | 88% | 5 | 1 | 0 | 3 | 0 | 2 | ⚠️ Review |
| SME | 92% | 3 | 0 | 0 | 8 | 1 | 0 | ⚠️ Review |
| SSB | 98% | 1 | 0 | 0 | 0 | 0 | 0 | ✅ Pass |
| Pension | 97% | 0 | 0 | 0 | 2 | 0 | 0 | ✅ Pass |
| **Total** | **94%** | **11** | **1** | **0** | **18** | **1** | **3** | ⚠️ Review |

#### Table 3.2: Data Quality Checks Detail

| Check ID | Check Name | SQL Logic | Severity | Current Period | Prior Period | Trend |
|----------|------------|-----------|----------|----------------|--------------|-------|
| DQ001 | Missing EIR | `WHERE n_effective_interest_rate IS NULL` | High | [Count] | [Count] | ⬇️ Improving |
| DQ002 | Default Accounts with Null Exposure | `WHERE n_default_flag = 1 AND n_exposure_at_default_ncy IS NULL` | Critical | [Count] | [Count] | ➡️ Stable |
| DQ003 | Negative EAD | `WHERE n_exposure_at_default_ncy < 0` | High | [Count] | [Count] | ⬇️ Improving |
| DQ004 | Missing Maturity Dates | `WHERE d_maturity_date IS NULL` | Medium | [Count] | [Count] | ➡️ Stable |
| DQ005 | Duplicate Account Numbers | `GROUP BY v_account_number HAVING COUNT(*) > 1` | High | [Count] | [Count] | ⬆️ Worsening |
| DQ006 | Interest in Suspense Inconsistency | `WHERE n_interest_in_suspense_ncy != calculated_iis` | Medium | [Count] | [Count] | ➡️ Stable |
| DQ007 | Missing PD Values | `WHERE n_twelve_months_pd IS NULL OR n_lifetime_pd IS NULL` | Critical | [Count] | [Count] | ⬇️ Improving |
| DQ008 | Missing LGD Values | `WHERE n_lgd_percent IS NULL` | Critical | [Count] | [Count] | ➡️ Stable |
| DQ009 | Stage Assignment Missing | `WHERE n_curr_ifrs_stage_skey IS NULL` | Critical | [Count] | [Count] | ⬇️ Improving |
| DQ010 | ECL Calculation Error | `WHERE n_lifetime_ecl_ncy != (EAD * PD * LGD/100)` | Critical | [Count] | [Count] | ⬇️ Improving |

### Implementation Requirements

#### Data Quality Score Calculation

```sql
-- Data Quality Score per Portfolio
WITH dq_checks AS (
    SELECT 
        n_portfolio_name,
        -- DQ001: Missing EIR
        SUM(CASE WHEN n_effective_interest_rate IS NULL THEN 1 ELSE 0 END) AS missing_eir,
        -- DQ002: Default Accounts with Null Exposure
        SUM(CASE WHEN n_default_flag = 1 AND n_exposure_at_default_ncy IS NULL THEN 1 ELSE 0 END) AS default_null_ead,
        -- DQ003: Negative EAD
        SUM(CASE WHEN n_exposure_at_default_ncy < 0 THEN 1 ELSE 0 END) AS negative_ead,
        -- DQ004: Missing Maturity Dates
        SUM(CASE WHEN d_maturity_date IS NULL THEN 1 ELSE 0 END) AS missing_maturity,
        -- DQ005: Duplicates (check separately)
        -- DQ006: Interest in Suspense Inconsistency
        SUM(CASE WHEN ABS(n_interest_in_suspense_ncy - calculated_iis) > 0.01 THEN 1 ELSE 0 END) AS iis_inconsistency,
        -- DQ007: Missing PD Values
        SUM(CASE WHEN n_twelve_months_pd IS NULL OR n_lifetime_pd IS NULL THEN 1 ELSE 0 END) AS missing_pd,
        -- DQ008: Missing LGD Values
        SUM(CASE WHEN n_lgd_percent IS NULL THEN 1 ELSE 0 END) AS missing_lgd,
        -- DQ009: Stage Assignment Missing
        SUM(CASE WHEN n_curr_ifrs_stage_skey IS NULL THEN 1 ELSE 0 END) AS missing_stage,
        -- DQ010: ECL Calculation Error
        SUM(CASE WHEN ABS(n_lifetime_ecl_ncy - (n_exposure_at_default_ncy * n_lifetime_pd * n_lgd_percent / 100)) > 0.01 THEN 1 ELSE 0 END) AS ecl_calc_error,
        COUNT(*) AS total_accounts
    FROM fct_reporting_lines
    WHERE fic_mis_date = @current_period_date
        AND n_run_key = @current_run_key
    GROUP BY n_portfolio_name
)
SELECT 
    n_portfolio_name,
    total_accounts,
    missing_eir,
    default_null_ead,
    negative_ead,
    missing_maturity,
    iis_inconsistency,
    missing_pd,
    missing_lgd,
    missing_stage,
    ecl_calc_error,
    -- Calculate score: 100 - (weighted sum of errors)
    100 - (
        (missing_eir * 1.0 + 
         default_null_ead * 5.0 + 
         negative_ead * 3.0 + 
         missing_maturity * 0.5 + 
         iis_inconsistency * 1.0 + 
         missing_pd * 5.0 + 
         missing_lgd * 5.0 + 
         missing_stage * 5.0 + 
         ecl_calc_error * 5.0) / NULLIF(total_accounts, 0) * 100
    ) AS data_quality_score
FROM dq_checks;
```

#### Severity Weighting

| Severity | Weight | Impact on Score |
|----------|--------|-----------------|
| Critical | 5.0 | Major impact |
| High | 3.0 | Moderate impact |
| Medium | 1.0 | Minor impact |
| Low | 0.5 | Minimal impact |

### Display Format
- **Scorecard**: Traffic light indicators (Green ≥95%, Yellow 85-94%, Red <85%)
- **Detailed Report**: Expandable rows showing affected accounts
- **Trend Analysis**: 12-month data quality trend chart

---

## 4️⃣ Parameter Reasonability Testing

### Purpose
Validate that PD, LGD, and EAD parameters are reasonable and consistent with observed trends.

### Required Output Tables

#### Table 4.1: PD Validation Summary

| Portfolio | Current Avg PD (12M) | Prior Avg PD (12M) | Change % | Observed Default Rate | PD vs Observed | Status |
|-----------|---------------------|-------------------|----------|----------------------|----------------|--------|
| Retail | [%] | [%] | [%] | [%] | [Ratio] | ✅/⚠️/❌ |
| Corporate | [%] | [%] | [%] | [%] | [Ratio] | ✅/⚠️/❌ |
| SME | [%] | [%] | [%] | [%] | [Ratio] | ✅/⚠️/❌ |
| SSB | [%] | [%] | [%] | [%] | [Ratio] | ✅/⚠️/❌ |
| Pension | [%] | [%] | [%] | [%] | [Ratio] | ✅/⚠️/❌ |

#### Table 4.2: PD by Segment Heatmap

| Portfolio | Stage 1 | Stage 2 (0-30) | Stage 2 (31-60) | Stage 2 (61-90) | Stage 2 (91+) | Stage 3 |
|-----------|---------|---------------|----------------|----------------|---------------|---------|
| Retail | [%] | [%] | [%] | [%] | [%] | [%] |
| Corporate | [%] | [%] | [%] | [%] | [%] | [%] |
| SME | [%] | [%] | [%] | [%] | [%] | [%] |
| SSB | [%] | [%] | [%] | [%] | [%] | [%] |
| Pension | [%] | [%] | [%] | [%] | [%] | [%] |

#### Table 4.3: LGD Validation Summary

| Portfolio | Current Avg LGD | Prior Avg LGD | Change % | Recovery Trend | LGD vs Collateral Coverage | Status |
|-----------|----------------|---------------|----------|----------------|----------------------------|--------|
| Retail | [%] | [%] | [%] | ⬆️/⬇️/➡️ | [Ratio] | ✅/⚠️/❌ |
| Corporate | [%] | [%] | [%] | ⬆️/⬇️/➡️ | [Ratio] | ✅/⚠️/❌ |
| SME | [%] | [%] | [%] | ⬆️/⬇️/➡️ | [Ratio] | ✅/⚠️/❌ |
| SSB | [%] | [%] | [%] | ⬆️/⬇️/➡️ | [Ratio] | ✅/⚠️/❌ |
| Pension | [%] | [%] | [%] | ⬆️/⬇️/➡️ | [Ratio] | ✅/⚠️/❌ |

#### Table 4.4: EAD Validation Summary

| Portfolio | Avg Limit Utilisation | Prior Utilisation | Change % | CCF Stability | Status |
|-----------|----------------------|-------------------|----------|---------------|--------|
| Retail | [%] | [%] | [%] | Stable/Volatile | ✅/⚠️/❌ |
| Corporate | [%] | [%] | [%] | Stable/Volatile | ✅/⚠️/❌ |
| SME | [%] | [%] | [%] | Stable/Volatile | ✅/⚠️/❌ |
| SSB | [%] | [%] | [%] | Stable/Volatile | ✅/⚠️/❌ |
| Pension | [%] | [%] | [%] | Stable/Volatile | ✅/⚠️/❌ |

### Implementation Requirements

#### PD Reasonability Checks

```sql
-- PD vs Observed Default Rate
WITH pd_summary AS (
    SELECT 
        n_portfolio_name,
        AVG(n_twelve_months_pd) AS avg_pd_12m,
        AVG(prior.n_twelve_months_pd) AS prior_avg_pd_12m
    FROM fct_reporting_lines curr
    LEFT JOIN fct_reporting_lines prior 
        ON curr.v_account_number = prior.v_account_number
        AND prior.fic_mis_date = @prior_period_date
    WHERE curr.fic_mis_date = @current_period_date
    GROUP BY n_portfolio_name
),
observed_defaults AS (
    SELECT 
        n_portfolio_name,
        COUNT(CASE WHEN n_default_flag = 1 THEN 1 END) * 100.0 / COUNT(*) AS observed_default_rate
    FROM fct_reporting_lines
    WHERE fic_mis_date = @current_period_date
    GROUP BY n_portfolio_name
)
SELECT 
    pd.n_portfolio_name,
    pd.avg_pd_12m,
    pd.prior_avg_pd_12m,
    ((pd.avg_pd_12m - pd.prior_avg_pd_12m) / NULLIF(pd.prior_avg_pd_12m, 0)) * 100 AS pd_change_pct,
    obs.observed_default_rate,
    pd.avg_pd_12m / NULLIF(obs.observed_default_rate, 0) AS pd_vs_observed_ratio,
    CASE 
        WHEN pd.avg_pd_12m / NULLIF(obs.observed_default_rate, 0) BETWEEN 0.8 AND 1.5 THEN '✅'
        WHEN pd.avg_pd_12m / NULLIF(obs.observed_default_rate, 0) BETWEEN 0.5 AND 2.0 THEN '⚠️'
        ELSE '❌'
    END AS status
FROM pd_summary pd
INNER JOIN observed_defaults obs ON pd.n_portfolio_name = obs.n_portfolio_name;
```

#### LGD Reasonability Checks

```sql
-- LGD vs Recovery Trend
WITH lgd_summary AS (
    SELECT 
        n_portfolio_name,
        AVG(n_lgd_percent) AS avg_lgd,
        AVG(prior.n_lgd_percent) AS prior_avg_lgd
    FROM fct_reporting_lines curr
    LEFT JOIN fct_reporting_lines prior 
        ON curr.v_account_number = prior.v_account_number
        AND prior.fic_mis_date = @prior_period_date
    WHERE curr.fic_mis_date = @current_period_date
    GROUP BY n_portfolio_name
),
recovery_trend AS (
    SELECT 
        n_portfolio_name,
        AVG(n_recovery_amount_ncy / NULLIF(n_exposure_at_default_ncy, 0)) * 100 AS avg_recovery_rate
    FROM fct_reporting_lines
    WHERE n_default_flag = 1
        AND fic_mis_date BETWEEN DATE_SUB(@current_period_date, INTERVAL 12 MONTH) AND @current_period_date
    GROUP BY n_portfolio_name
)
SELECT 
    lgd.n_portfolio_name,
    lgd.avg_lgd,
    lgd.prior_avg_lgd,
    ((lgd.avg_lgd - lgd.prior_avg_lgd) / NULLIF(lgd.prior_avg_lgd, 0)) * 100 AS lgd_change_pct,
    (100 - rec.avg_recovery_rate) AS implied_lgd_from_recovery,
    CASE 
        WHEN rec.avg_recovery_rate > 50 THEN '⬇️'
        WHEN rec.avg_recovery_rate < 30 THEN '⬆️'
        ELSE '➡️'
    END AS recovery_trend,
    CASE 
        WHEN ABS(lgd.avg_lgd - (100 - rec.avg_recovery_rate)) < 10 THEN '✅'
        WHEN ABS(lgd.avg_lgd - (100 - rec.avg_recovery_rate)) < 20 THEN '⚠️'
        ELSE '❌'
    END AS status
FROM lgd_summary lgd
LEFT JOIN recovery_trend rec ON lgd.n_portfolio_name = rec.n_portfolio_name;
```

#### EAD Reasonability Checks

```sql
-- CCF Stability Check
WITH ccf_calculation AS (
    SELECT 
        n_portfolio_name,
        fic_mis_date,
        AVG((n_exposure_at_default_ncy - n_outstanding_balance_ncy) / NULLIF(n_credit_limit_ncy - n_outstanding_balance_ncy, 0)) AS avg_ccf
    FROM fct_reporting_lines
    WHERE n_credit_limit_ncy > n_outstanding_balance_ncy
        AND fic_mis_date BETWEEN DATE_SUB(@current_period_date, INTERVAL 12 MONTH) AND @current_period_date
    GROUP BY n_portfolio_name, fic_mis_date
),
ccf_stability AS (
    SELECT 
        n_portfolio_name,
        AVG(avg_ccf) AS mean_ccf,
        STDDEV(avg_ccf) AS stddev_ccf,
        STDDEV(avg_ccf) / NULLIF(AVG(avg_ccf), 0) AS coefficient_of_variation
    FROM ccf_calculation
    GROUP BY n_portfolio_name
)
SELECT 
    n_portfolio_name,
    mean_ccf AS avg_ccf,
    coefficient_of_variation,
    CASE 
        WHEN coefficient_of_variation < 0.1 THEN 'Stable'
        WHEN coefficient_of_variation < 0.2 THEN 'Moderate'
        ELSE 'Volatile'
    END AS ccf_stability,
    CASE 
        WHEN coefficient_of_variation < 0.15 THEN '✅'
        WHEN coefficient_of_variation < 0.25 THEN '⚠️'
        ELSE '❌'
    END AS status
FROM ccf_stability;
```

### Reasonability Thresholds

| Parameter | Check | Pass Threshold | Warning Threshold | Fail Threshold |
|-----------|-------|----------------|-------------------|----------------|
| PD | PD vs Observed Default Rate | 0.8 - 1.5x | 0.5 - 2.0x | Outside range |
| PD | Period-over-Period Change | < 20% | 20% - 50% | > 50% |
| LGD | LGD vs Recovery Trend | Within 10% | Within 20% | > 20% difference |
| LGD | Period-over-Period Change | < 15% | 15% - 30% | > 30% |
| EAD | CCF Coefficient of Variation | < 0.15 | 0.15 - 0.25 | > 0.25 |

---

## 5️⃣ Portfolio Analytics (Risk Intelligence Layer)

### Purpose
Provide risk insights beyond standard Oracle outputs - identify concentration risks, watchlist exposures, and key ECL drivers.

### Required Output Tables

#### Table 5.1: Top 20 ECL Drivers

| Rank | Account Number | Customer Name | Portfolio | Stage | EAD | ECL | ECL % of Total | Reason |
|------|----------------|---------------|-----------|-------|-----|-----|----------------|--------|
| 1 | [Account] | [Name] | [Portfolio] | [Stage] | [Amount] | [Amount] | [%] | [High PD / High LGD / High EAD] |
| 2 | [Account] | [Name] | [Portfolio] | [Stage] | [Amount] | [Amount] | [%] | [High PD / High LGD / High EAD] |
| ... | ... | ... | ... | ... | ... | ... | ... | ... |
| 20 | [Account] | [Name] | [Portfolio] | [Stage] | [Amount] | [Amount] | [%] | [High PD / High LGD / High EAD] |

#### Table 5.2: High-Risk Sectors

| Sector | Exposure Count | Total EAD | Total ECL | ECL % | Avg PD | Avg LGD | Trend |
|--------|---------------|-----------|-----------|-------|--------|---------|-------|
| Construction | [Count] | [Amount] | [Amount] | [%] | [%] | [%] | ⬆️ Increasing |
| Retail Trade | [Count] | [Amount] | [Amount] | [%] | [%] | [%] | ➡️ Stable |
| Hospitality | [Count] | [Amount] | [Amount] | [%] | [%] | [%] | ⬇️ Decreasing |
| Manufacturing | [Count] | [Amount] | [Amount] | [%] | [%] | [%] | ➡️ Stable |

#### Table 5.3: Watchlist Exposures

| Account Number | Customer Name | Watchlist Reason | Exposure | ECL | Days on Watchlist | Action Required |
|----------------|---------------|------------------|----------|-----|-------------------|-----------------|
| [Account] | [Name] | DPD > 90 | [Amount] | [Amount] | [Days] | Review for Stage 3 |
| [Account] | [Name] | Covenant Breach | [Amount] | [Amount] | [Days] | Restructure |
| [Account] | [Name] | Credit Limit Exceeded | [Amount] | [Amount] | [Days] | Reduce exposure |

#### Table 5.4: Restructured Book Impact

| Restructure Type | Count | Total EAD | Total ECL | ECL % | Avg Days Since Restructure | Status |
|------------------|-------|-----------|-----------|-------|---------------------------|--------|
| Payment Holiday | [Count] | [Amount] | [Amount] | [%] | [Days] | Active |
| Principal Reduction | [Count] | [Amount] | [Amount] | [%] | [Days] | Active |
| Interest Rate Reduction | [Count] | [Amount] | [Amount] | [%] | [Days] | Active |
| Term Extension | [Count] | [Amount] | [Amount] | [%] | [Days] | Active |

#### Table 5.5: Concentration Risk Analysis

| Concentration Metric | Current | Limit | % of Limit | Status |
|---------------------|---------|-------|------------|--------|
| Top 10 Customers | [Amount] | [Amount] | [%] | ✅/⚠️/❌ |
| Top 10 Sectors | [Amount] | [Amount] | [%] | ✅/⚠️/❌ |
| Top 10 Geographic Regions | [Amount] | [Amount] | [%] | ✅/⚠️/❌ |
| Single Largest Exposure | [Amount] | [Amount] | [%] | ✅/⚠️/❌ |

### Implementation Requirements

#### Top ECL Drivers Query

```sql
-- Top 20 ECL Drivers
SELECT 
    ROW_NUMBER() OVER (ORDER BY n_lifetime_ecl_ncy DESC) AS rank,
    v_account_number,
    v_customer_name,
    n_portfolio_name,
    n_stage_descr,
    n_exposure_at_default_ncy AS ead,
    n_lifetime_ecl_ncy AS ecl,
    (n_lifetime_ecl_ncy / SUM(n_lifetime_ecl_ncy) OVER ()) * 100 AS ecl_pct_of_total,
    CASE 
        WHEN n_twelve_months_pd > 0.10 THEN 'High PD'
        WHEN n_lgd_percent > 60 THEN 'High LGD'
        WHEN n_exposure_at_default_ncy > 1000000 THEN 'High EAD'
        ELSE 'Combined Factors'
    END AS reason
FROM fct_reporting_lines
WHERE fic_mis_date = @current_period_date
    AND n_run_key = @current_run_key
ORDER BY n_lifetime_ecl_ncy DESC
LIMIT 20;
```

#### Sector Risk Analysis

```sql
-- High-Risk Sectors
SELECT 
    v_sector_code,
    v_sector_name,
    COUNT(*) AS exposure_count,
    SUM(n_exposure_at_default_ncy) AS total_ead,
    SUM(n_lifetime_ecl_ncy) AS total_ecl,
    (SUM(n_lifetime_ecl_ncy) / SUM(n_exposure_at_default_ncy)) * 100 AS ecl_percentage,
    AVG(n_twelve_months_pd) * 100 AS avg_pd,
    AVG(n_lgd_percent) AS avg_lgd,
    CASE 
        WHEN AVG(n_twelve_months_pd) > LAG(AVG(n_twelve_months_pd)) OVER (ORDER BY fic_mis_date) THEN '⬆️ Increasing'
        WHEN AVG(n_twelve_months_pd) < LAG(AVG(n_twelve_months_pd)) OVER (ORDER BY fic_mis_date) THEN '⬇️ Decreasing'
        ELSE '➡️ Stable'
    END AS trend
FROM fct_reporting_lines
WHERE fic_mis_date = @current_period_date
GROUP BY v_sector_code, v_sector_name
HAVING SUM(n_lifetime_ecl_ncy) > 10000  -- Minimum threshold
ORDER BY total_ecl DESC;
```

---

## 6️⃣ GL & Finance Reconciliation

### Purpose
Reconcile ECL calculations with General Ledger postings to ensure finance teams can confidently post numbers.

### Required Output Tables

#### Table 6.1: ECL vs GL Reconciliation

| Portfolio | Model ECL (Lifetime) | GL Posted ECL | Variance | Variance % | Status | Notes |
|-----------|---------------------|---------------|----------|------------|--------|-------|
| Retail | [Amount] | [Amount] | [Amount] | [%] | ✅/⚠️/❌ | [Reconciliation notes] |
| Corporate | [Amount] | [Amount] | [Amount] | [%] | ✅/⚠️/❌ | [Reconciliation notes] |
| SME | [Amount] | [Amount] | [Amount] | [%] | ✅/⚠️/❌ | [Reconciliation notes] |
| SSB | [Amount] | [Amount] | [Amount] | [%] | ✅/⚠️/❌ | [Reconciliation notes] |
| Pension | [Amount] | [Amount] | [Amount] | [%] | ✅/⚠️/❌ | [Reconciliation notes] |
| **Total** | **[Amount]** | **[Amount]** | **[Amount]** | **[%]** | **✅/⚠️/❌** | |

#### Table 6.2: Interest in Suspense Alignment

| Portfolio | Model IIS | GL IIS | Variance | Variance % | Status |
|-----------|-----------|--------|----------|------------|--------|
| Retail | [Amount] | [Amount] | [Amount] | [%] | ✅/⚠️/❌ |
| Corporate | [Amount] | [Amount] | [Amount] | [%] | ✅/⚠️/❌ |
| SME | [Amount] | [Amount] | [Amount] | [%] | ✅/⚠️/❌ |
| SSB | [Amount] | [Amount] | [Amount] | [%] | ✅/⚠️/❌ |
| Pension | [Amount] | [Amount] | [Amount] | [%] | ✅/⚠️/❌ |
| **Total** | **[Amount]** | **[Amount]** | **[Amount]** | **[%]** | **✅/⚠️/❌** |

#### Table 6.3: Write-off Movement Check

| Period | Write-offs (Model) | Write-offs (GL) | Variance | Status |
|--------|-------------------|-----------------|----------|--------|
| Current | [Amount] | [Amount] | [Amount] | ✅/⚠️/❌ |
| Prior | [Amount] | [Amount] | [Amount] | ✅/⚠️/❌ |
| Change | [Amount] | [Amount] | [Amount] | ✅/⚠️/❌ |

### Implementation Requirements

#### ECL Reconciliation Logic

```sql
-- ECL vs GL Reconciliation
WITH model_ecl AS (
    SELECT 
        n_portfolio_name,
        SUM(n_lifetime_ecl_ncy) AS model_ecl_lifetime,
        SUM(n_12m_ecl_ncy) AS model_ecl_12m
    FROM fct_reporting_lines
    WHERE fic_mis_date = @current_period_date
        AND n_run_key = @current_run_key
    GROUP BY n_portfolio_name
),
gl_ecl AS (
    -- This would typically come from GL system via API or staging table
    SELECT 
        portfolio_name,
        SUM(ecl_balance) AS gl_ecl_posted
    FROM gl_staging_table  -- Replace with actual GL source
    WHERE accounting_date = @current_period_date
        AND account_code LIKE 'ECL%'
    GROUP BY portfolio_name
)
SELECT 
    COALESCE(model.n_portfolio_name, gl.portfolio_name) AS portfolio,
    model.model_ecl_lifetime,
    gl.gl_ecl_posted,
    (model.model_ecl_lifetime - gl.gl_ecl_posted) AS variance,
    ((model.model_ecl_lifetime - gl.gl_ecl_posted) / NULLIF(gl.gl_ecl_posted, 0)) * 100 AS variance_pct,
    CASE 
        WHEN ABS((model.model_ecl_lifetime - gl.gl_ecl_posted) / NULLIF(gl.gl_ecl_posted, 0)) < 0.01 THEN '✅'
        WHEN ABS((model.model_ecl_lifetime - gl.gl_ecl_posted) / NULLIF(gl.gl_ecl_posted, 0)) < 0.05 THEN '⚠️'
        ELSE '❌'
    END AS status,
    CASE 
        WHEN ABS((model.model_ecl_lifetime - gl.gl_ecl_posted) / NULLIF(gl.gl_ecl_posted, 0)) > 0.01 
        THEN 'Investigate timing differences, rounding, or missing accounts'
        ELSE 'Reconciled'
    END AS notes
FROM model_ecl model
FULL OUTER JOIN gl_ecl gl ON model.n_portfolio_name = gl.portfolio_name;
```

#### Reconciliation Tolerance

| Metric | Tolerance | Action Required if Exceeded |
|--------|-----------|---------------------------|
| ECL Variance % | < 1% | ✅ Pass - No action |
| ECL Variance % | 1% - 5% | ⚠️ Review - Investigate timing/rounding |
| ECL Variance % | > 5% | ❌ Fail - Detailed investigation required |
| IIS Variance % | < 0.5% | ✅ Pass - No action |
| IIS Variance % | 0.5% - 2% | ⚠️ Review - Check calculation logic |
| IIS Variance % | > 2% | ❌ Fail - Detailed investigation required |

---

## 7️⃣ Overlay Governance Section

### Purpose
Document and validate management overlays to make them audit-defensible.

### Required Output Tables

#### Table 7.1: Overlay Summary

| Overlay ID | Overlay Name | Business Rationale | Portfolio Affected | ECL Impact | Direction | Status |
|------------|--------------|-------------------|-------------------|------------|-----------|--------|
| OV001 | COVID-19 Sector Adjustment | [Rationale] | Hospitality, Retail | [Amount] | Increase | ✅ Approved |
| OV002 | Economic Uncertainty Buffer | [Rationale] | All | [Amount] | Increase | ✅ Approved |
| OV003 | Model Limitation Adjustment | [Rationale] | SME | [Amount] | Increase | ⚠️ Pending Review |
| OV004 | Forward-Looking Adjustment | [Rationale] | Corporate | [Amount] | Increase | ✅ Approved |

#### Table 7.2: Overlay Detail

| Overlay ID | Quantitative Impact | Accounts Affected | Avg ECL Increase per Account | Validation Check | Documentation Link |
|------------|---------------------|-------------------|------------------------------|------------------|-------------------|
| OV001 | [Amount] | [Count] | [Amount] | ✅ Passed | [Link to doc] |
| OV002 | [Amount] | [Count] | [Amount] | ✅ Passed | [Link to doc] |
| OV003 | [Amount] | [Count] | [Amount] | ⚠️ Review | [Link to doc] |
| OV004 | [Amount] | [Count] | [Amount] | ✅ Passed | [Link to doc] |

#### Table 7.3: Overlay Directional Consistency Check

| Overlay ID | Expected Direction | Actual Direction | Consistency | Status |
|------------|-------------------|------------------|-------------|--------|
| OV001 | Increase (Economic stress) | Increase | ✅ Consistent | ✅ Pass |
| OV002 | Increase (Uncertainty) | Increase | ✅ Consistent | ✅ Pass |
| OV003 | Increase (Model limitation) | Decrease | ❌ Inconsistent | ❌ Fail |
| OV004 | Increase (Forward-looking) | Increase | ✅ Consistent | ✅ Pass |

### Implementation Requirements

#### Overlay Tracking Table Structure

```sql
-- Overlay Master Table (to be created)
CREATE TABLE IF NOT EXISTS ifrs9_overlays (
    overlay_id VARCHAR(20) PRIMARY KEY,
    overlay_name VARCHAR(200),
    business_rationale TEXT,
    portfolio_affected VARCHAR(200),
    overlay_type VARCHAR(50), -- 'PD', 'LGD', 'EAD', 'ECL'
    overlay_direction VARCHAR(20), -- 'Increase', 'Decrease'
    approval_status VARCHAR(20), -- 'Approved', 'Pending', 'Rejected'
    approved_by VARCHAR(100),
    approval_date DATE,
    effective_from DATE,
    effective_to DATE,
    documentation_link VARCHAR(500),
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Overlay Application Table (links overlays to accounts)
CREATE TABLE IF NOT EXISTS ifrs9_overlay_applications (
    overlay_app_id INT AUTO_INCREMENT PRIMARY KEY,
    overlay_id VARCHAR(20),
    account_number VARCHAR(50),
    fic_mis_date DATE,
    overlay_amount DECIMAL(18,2),
    overlay_percentage DECIMAL(5,2),
    FOREIGN KEY (overlay_id) REFERENCES ifrs9_overlays(overlay_id)
);
```

#### Overlay Validation Query

```sql
-- Overlay Impact Summary
SELECT 
    ov.overlay_id,
    ov.overlay_name,
    ov.business_rationale,
    ov.portfolio_affected,
    SUM(ov_app.overlay_amount) AS total_ecl_impact,
    COUNT(DISTINCT ov_app.account_number) AS accounts_affected,
    AVG(ov_app.overlay_amount) AS avg_ecl_increase_per_account,
    ov.overlay_direction AS expected_direction,
    CASE 
        WHEN SUM(ov_app.overlay_amount) > 0 AND ov.overlay_direction = 'Increase' THEN '✅ Consistent'
        WHEN SUM(ov_app.overlay_amount) < 0 AND ov.overlay_direction = 'Decrease' THEN '✅ Consistent'
        ELSE '❌ Inconsistent'
    END AS directional_consistency,
    ov.approval_status,
    ov.documentation_link
FROM ifrs9_overlays ov
LEFT JOIN ifrs9_overlay_applications ov_app ON ov.overlay_id = ov_app.overlay_id
WHERE ov_app.fic_mis_date = @current_period_date
GROUP BY ov.overlay_id, ov.overlay_name, ov.business_rationale, ov.portfolio_affected, 
         ov.overlay_direction, ov.approval_status, ov.documentation_link;
```

### Overlay Governance Requirements

1. **Business Rationale**: Must be documented with quantitative justification
2. **Approval Process**: Requires sign-off from Risk, Finance, and Audit
3. **Review Frequency**: Annual review minimum, quarterly for material overlays
4. **Documentation**: Must link to supporting documentation
5. **Directional Consistency**: Overlay direction must align with business rationale

---

## 📊 Delivery Format & System Requirements

### Monthly Pack Structure

#### Page Order (PDF / Power BI / Dashboard)

1. **Executive Summary** (1 page)
   - Key metrics at a glance
   - ECL movement summary
   - Top 3 issues requiring attention

2. **ECL Movement Bridge** (1-2 pages)
   - Full movement table
   - Waterfall visualization

3. **Stage Migration Analysis** (2 pages)
   - Migration summary
   - Red flag exceptions

4. **Data Quality Scorecard** (1 page)
   - Portfolio scores
   - Top 10 data quality issues

5. **Parameter Trends** (2 pages)
   - PD/LGD/EAD validation tables
   - Trend charts

6. **Portfolio Risk Insights** (2 pages)
   - Top 20 ECL drivers
   - Sector analysis
   - Concentration risk

7. **GL Reconciliation** (1 page)
   - ECL reconciliation
   - IIS alignment
   - Write-off movement

8. **Overlay Governance** (1 page)
   - Overlay summary
   - Approval status

**Total: 11-13 pages**

### System Dashboard Requirements

#### Technology Stack Recommendations

| Component | Technology | Purpose |
|-----------|-----------|---------|
| **Backend** | Python/Flask or Node.js | API for data retrieval |
| **Database** | MySQL/PostgreSQL | Store validation results |
| **Frontend** | React/Vue.js | Interactive dashboard |
| **Visualization** | Power BI / Tableau / D3.js | Charts and graphs |
| **Reporting** | PDF Generator (ReportLab) | Monthly pack generation |
| **Scheduling** | Cron / Airflow | Automated monthly runs |

#### Dashboard Features

1. **Interactive Filters**
   - Date range selector
   - Portfolio filter
   - Stage filter
   - Exception type filter

2. **Drill-down Capability**
   - Click any summary metric to see account-level detail
   - Export functionality for all tables

3. **Alert System**
   - Email notifications for red flags
   - Threshold-based alerts
   - Exception workflow management

4. **Historical Comparison**
   - 12-month trend views
   - Period-over-period comparisons
   - Year-over-year analysis

### Database Schema Requirements

#### Core Validation Tables

```sql
-- Validation Run Log
CREATE TABLE IF NOT EXISTS validation_runs (
    run_id INT AUTO_INCREMENT PRIMARY KEY,
    run_date DATE,
    fic_mis_date DATE,
    run_key INT,
    validation_status VARCHAR(20), -- 'Pass', 'Warning', 'Fail'
    total_exceptions INT,
    created_by VARCHAR(100),
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Exception Log
CREATE TABLE IF NOT EXISTS validation_exceptions (
    exception_id INT AUTO_INCREMENT PRIMARY KEY,
    run_id INT,
    exception_type VARCHAR(50), -- 'DQ001', 'RF001', etc.
    exception_severity VARCHAR(20), -- 'Critical', 'High', 'Medium', 'Low'
    account_number VARCHAR(50),
    portfolio_name VARCHAR(100),
    exception_description TEXT,
    exception_value DECIMAL(18,2),
    status VARCHAR(20), -- 'Open', 'Resolved', 'Accepted'
    resolved_by VARCHAR(100),
    resolved_date DATE,
    resolution_notes TEXT,
    FOREIGN KEY (run_id) REFERENCES validation_runs(run_id)
);

-- ECL Movement Bridge Results
CREATE TABLE IF NOT EXISTS ecl_movement_bridge (
    bridge_id INT AUTO_INCREMENT PRIMARY KEY,
    run_id INT,
    component_name VARCHAR(100),
    component_value DECIMAL(18,2),
    prior_period_value DECIMAL(18,2),
    variance DECIMAL(18,2),
    variance_pct DECIMAL(5,2),
    FOREIGN KEY (run_id) REFERENCES validation_runs(run_id)
);

-- Stage Migration Results
CREATE TABLE IF NOT EXISTS stage_migration_results (
    migration_id INT AUTO_INCREMENT PRIMARY KEY,
    run_id INT,
    from_stage INT,
    to_stage INT,
    account_count INT,
    total_ead DECIMAL(18,2),
    ecl_impact DECIMAL(18,2),
    FOREIGN KEY (run_id) REFERENCES validation_runs(run_id)
);

-- Data Quality Scores
CREATE TABLE IF NOT EXISTS data_quality_scores (
    score_id INT AUTO_INCREMENT PRIMARY KEY,
    run_id INT,
    portfolio_name VARCHAR(100),
    overall_score DECIMAL(5,2),
    missing_eir INT,
    missing_ead INT,
    negative_ead INT,
    missing_maturity INT,
    duplicates INT,
    iis_inconsistency INT,
    missing_pd INT,
    missing_lgd INT,
    missing_stage INT,
    ecl_calc_error INT,
    FOREIGN KEY (run_id) REFERENCES validation_runs(run_id)
);
```

---

## 🔄 Automated Validation Workflow

### Monthly Validation Process

```
1. Data Extraction
   ├─ Extract current period ECL data
   ├─ Extract prior period ECL data
   ├─ Extract GL data
   └─ Extract overlay data

2. Validation Execution
   ├─ Run ECL Movement Bridge calculation
   ├─ Run Stage Migration Analysis
   ├─ Run Data Quality Checks
   ├─ Run Parameter Reasonability Tests
   ├─ Run Portfolio Analytics
   ├─ Run GL Reconciliation
   └─ Run Overlay Validation

3. Exception Detection
   ├─ Identify red flags
   ├─ Calculate data quality scores
   ├─ Flag parameter anomalies
   └─ Identify reconciliation variances

4. Report Generation
   ├─ Generate PDF monthly pack
   ├─ Update dashboard
   ├─ Send email alerts
   └─ Archive results

5. Review & Approval
   ├─ Risk review
   ├─ Finance review
   ├─ Audit review
   └─ EXCO presentation
```

### Validation Schedule

| Task | Frequency | Timing | Owner |
|------|-----------|--------|-------|
| Data Extraction | Monthly | Day 1-2 | IT/Data Team |
| Validation Execution | Monthly | Day 3 | Risk Analytics |
| Exception Review | Monthly | Day 4-5 | Risk Team |
| Report Generation | Monthly | Day 6 | Risk Analytics |
| Finance Review | Monthly | Day 7-8 | Finance Team |
| Audit Review | Monthly | Day 9-10 | Audit Team |
| EXCO Presentation | Monthly | Day 11-12 | Risk Management |

---

## ✅ Success Criteria

### System Acceptance Criteria

| Criterion | Target | Measurement |
|-----------|--------|-------------|
| **Data Quality Score** | ≥ 95% | Average across all portfolios |
| **ECL Reconciliation** | < 1% variance | Model vs GL reconciliation |
| **Red Flag Resolution** | 100% reviewed | All exceptions documented |
| **Report Generation Time** | < 2 hours | End-to-end automation |
| **User Satisfaction** | ≥ 4/5 | Stakeholder survey |

### Audit Readiness

- ✅ All ECL movements explained
- ✅ All stage migrations documented
- ✅ All overlays justified and approved
- ✅ All data quality issues tracked
- ✅ All reconciliations completed
- ✅ All exceptions resolved or accepted

---

## 📝 Implementation Phases

### Phase 1: Foundation (Weeks 1-4)
- Database schema creation
- Core validation queries development
- Basic dashboard framework

### Phase 2: Core Modules (Weeks 5-8)
- ECL Movement Bridge
- Stage Migration Analysis
- Data Quality Dashboard

### Phase 3: Advanced Modules (Weeks 9-12)
- Parameter Reasonability Testing
- Portfolio Analytics
- GL Reconciliation

### Phase 4: Governance & Reporting (Weeks 13-16)
- Overlay Governance Module
- PDF Report Generation
- Automated Workflow

### Phase 5: Testing & Deployment (Weeks 17-20)
- User Acceptance Testing
- Performance Optimization
- Production Deployment

---

## 📞 Support & Maintenance

### Key Contacts

| Role | Responsibility |
|------|---------------|
| **Risk Analytics** | Validation logic, parameter testing |
| **Finance** | GL reconciliation, posting validation |
| **IT/Data** | Data extraction, system maintenance |
| **Audit** | Review and validation of outputs |

### Maintenance Requirements

- **Monthly**: Run validation pack, review exceptions
- **Quarterly**: Review parameter thresholds, update overlays
- **Annually**: Full system review, update documentation

---

## 📚 Appendix

### A. Glossary

| Term | Definition |
|------|------------|
| **ECL** | Expected Credit Loss |
| **PD** | Probability of Default |
| **LGD** | Loss Given Default |
| **EAD** | Exposure at Default |
| **SICR** | Significant Increase in Credit Risk |
| **IIS** | Interest in Suspense |
| **CCF** | Credit Conversion Factor |
| **GL** | General Ledger |

### B. Reference Documents

- IFRS 9 Standard
- Internal IFRS 9 Policy Document
- Model Documentation
- Overlay Policy Document

---

**Document Version**: 1.0  
**Last Updated**: [Date]  
**Owner**: Risk Analytics Team  
**Review Frequency**: Quarterly

