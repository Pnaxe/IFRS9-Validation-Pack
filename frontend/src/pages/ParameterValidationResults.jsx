import { useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { getPDValidationSummary, getLGDValidationSummary, getEADValidationSummary } from '../api/api'
import { formatPercent, formatNumber } from '../utils/format'
import './DataManagement.css'
import './ParameterValidation.css'

export default function ParameterValidationResults() {
  const [searchParams] = useSearchParams()
  const current_period_date = searchParams.get('current_period_date') || ''
  const prior_period_date = searchParams.get('prior_period_date') || ''
  const current_run_key = searchParams.get('current_run_key') || '1'
  const prior_run_key = searchParams.get('prior_run_key') || '1'

  const params = {
    current_period_date,
    prior_period_date,
    current_run_key: Number(current_run_key) || 1,
    prior_run_key: Number(prior_run_key) || 1
  }

  const { data: pdSummary, isLoading: pdLoading, isError: pdError, error: pdErr } = useQuery({
    queryKey: ['pd-summary-results', params],
    queryFn: () => getPDValidationSummary(params),
    enabled: !!current_period_date
  })

  const { data: lgdSummary, isLoading: lgdLoading, isError: lgdError, error: lgdErr } = useQuery({
    queryKey: ['lgd-summary-results', params],
    queryFn: () => getLGDValidationSummary(params),
    enabled: !!current_period_date
  })

  const { data: eadSummary, isLoading: eadLoading, isError: eadError, error: eadErr } = useQuery({
    queryKey: ['ead-summary-results', params],
    queryFn: () => getEADValidationSummary(params),
    enabled: !!current_period_date
  })

  const isLoading = pdLoading || lgdLoading || eadLoading
  const isError = pdError || lgdError || eadError
  const error = pdErr || lgdErr || eadErr

  return (
    <div className="parameter-validation-page reports-container">
      {/* Header – results view */}
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">Parameter Reasonability Testing – Results</h2>
          <p className="report-subtitle">
            PD, LGD and EAD validation summaries for the selected period and run.
          </p>
        </div>
        <div className="report-header-right" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Link to="/parameter-validation" className="btn-checklist ecl-movement-results-back-btn">
            <ArrowLeft size={16} />
            Back to Parameter Validation
          </Link>
        </div>
      </div>

      {/* Applied params bar */}
      {current_period_date && (
        <div className="filters-container" style={{ flexShrink: 0 }}>
          <div className="report-filters">
            <div className="stage-migration-applied-params">
              <span className="stage-migration-param">
                <strong>Current Period:</strong> {current_period_date}
              </span>
              <span className="stage-migration-param">
                <strong>Prior Period:</strong> {prior_period_date}
              </span>
              <span className="stage-migration-param">
                <strong>Run Key:</strong> {current_run_key}
              </span>
            </div>
          </div>
        </div>
      )}

      {!current_period_date ? (
        <div className="parameter-validation-state">
          No parameters provided. Execute from the Parameter Validation page to view results.
        </div>
      ) : isLoading ? (
        <div className="parameter-validation-state">Loading results...</div>
      ) : isError ? (
        <div className="ecl-movement-results-error">Failed to load results: {error?.message}</div>
      ) : (
        <>
          {/* PD Validation Summary */}
          <div className="parameter-validation-table-card">
            <div className="card-header">
              <h2>PD Validation Summary</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Portfolio</th>
                    <th style={{ textAlign: 'right' }}>Current Avg PD (12M)</th>
                    <th style={{ textAlign: 'right' }}>Prior Avg PD (12M)</th>
                    <th style={{ textAlign: 'right' }}>Change %</th>
                    <th style={{ textAlign: 'right' }}>Observed Default Rate</th>
                    <th style={{ textAlign: 'right' }}>PD vs Observed</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pdSummary?.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{row.portfolio}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.current_avg_pd_12m)}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.prior_avg_pd_12m)}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.change_pct)}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.observed_default_rate)}</td>
                      <td style={{ textAlign: 'right' }}>{formatNumber(row.pd_vs_observed)}</td>
                      <td style={{ textAlign: 'center' }}>{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* LGD Validation Summary */}
          <div className="parameter-validation-table-card">
            <div className="card-header">
              <h2>LGD Validation Summary</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Portfolio</th>
                    <th style={{ textAlign: 'right' }}>Current Avg LGD</th>
                    <th style={{ textAlign: 'right' }}>Prior Avg LGD</th>
                    <th style={{ textAlign: 'right' }}>Change %</th>
                    <th style={{ textAlign: 'center' }}>Recovery Trend</th>
                    <th style={{ textAlign: 'right' }}>LGD vs Collateral</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {lgdSummary?.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{row.portfolio}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.current_avg_lgd)}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.prior_avg_lgd)}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.change_pct)}</td>
                      <td style={{ textAlign: 'center' }}>{row.recovery_trend}</td>
                      <td style={{ textAlign: 'right' }}>{formatNumber(row.lgd_vs_collateral_coverage)}</td>
                      <td style={{ textAlign: 'center' }}>{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* EAD Validation Summary */}
          <div className="parameter-validation-table-card">
            <div className="card-header">
              <h2>EAD Validation Summary</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Portfolio</th>
                    <th style={{ textAlign: 'right' }}>Avg Limit Utilisation</th>
                    <th style={{ textAlign: 'right' }}>Prior Utilisation</th>
                    <th style={{ textAlign: 'right' }}>Change %</th>
                    <th style={{ textAlign: 'center' }}>CCF Stability</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {eadSummary?.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{row.portfolio}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.avg_limit_utilisation)}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.prior_utilisation)}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.change_pct)}</td>
                      <td style={{ textAlign: 'center' }}>{row.ccf_stability}</td>
                      <td style={{ textAlign: 'center' }}>{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

