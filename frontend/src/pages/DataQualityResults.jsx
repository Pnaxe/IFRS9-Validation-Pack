import { useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { getDataQualityScorecard, getDataQualityChecks } from '../api/api'
import './DataManagement.css'
import './DataQuality.css'

export default function DataQualityResults() {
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

  const { data: scorecard, isLoading: scorecardLoading, isError: scorecardError, error: scorecardErr } = useQuery({
    queryKey: ['data-quality-scorecard-results', params],
    queryFn: () =>
      getDataQualityScorecard({
        current_period_date: params.current_period_date,
        current_run_key: params.current_run_key
      }),
    enabled: !!current_period_date
  })

  const { data: checks, isLoading: checksLoading, isError: checksError, error: checksErr } = useQuery({
    queryKey: ['data-quality-checks-results', params],
    queryFn: () =>
      getDataQualityChecks({
        current_period_date: params.current_period_date,
        prior_period_date: params.prior_period_date,
        current_run_key: params.current_run_key,
        prior_run_key: params.prior_run_key
      }),
    enabled: !!current_period_date
  })

  const isLoading = scorecardLoading || checksLoading
  const isError = scorecardError || checksError
  const error = scorecardErr || checksErr

  const getStatusClass = (score) => {
    if (score >= 95) return 'data-quality-badge data-quality-badge-green'
    if (score >= 85) return 'data-quality-badge data-quality-badge-yellow'
    return 'data-quality-badge data-quality-badge-red'
  }

  const getSeverityClass = (severity) => {
    if (severity === 'Critical') return 'data-quality-badge data-quality-badge-critical'
    if (severity === 'High') return 'data-quality-badge data-quality-badge-high'
    return 'data-quality-badge data-quality-badge-medium'
  }

  return (
    <div className="data-quality-page reports-container">
      {/* Header – match other results pages */}
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">Data Quality & Completeness – Results</h2>
          <p className="report-subtitle">
            Scorecard by portfolio and detailed data quality checks for the selected period and run.
          </p>
        </div>
        <div className="report-header-right" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Link to="/data-quality" className="btn-checklist ecl-movement-results-back-btn">
            <ArrowLeft size={16} />
            Back to Data Quality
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
        <div className="data-quality-state">
          No parameters provided. Execute a run from the Data Quality page to view results.
        </div>
      ) : isLoading ? (
        <div className="data-quality-state">Loading results...</div>
      ) : isError ? (
        <div className="ecl-movement-results-error">Failed to load results: {error?.message}</div>
      ) : (
        <>
          {/* Data Quality Scorecard */}
          <div className="data-quality-table-card">
            <div className="card-header">
              <h2>Data Quality Scorecard</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Portfolio</th>
                    <th style={{ textAlign: 'right' }}>Overall Score</th>
                    <th style={{ textAlign: 'right' }}>Missing EIR</th>
                    <th style={{ textAlign: 'right' }}>Missing EAD</th>
                    <th style={{ textAlign: 'right' }}>Negative EAD</th>
                    <th style={{ textAlign: 'right' }}>Missing Maturity</th>
                    <th style={{ textAlign: 'right' }}>Duplicates</th>
                    <th style={{ textAlign: 'right' }}>IIS Issues</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {scorecard?.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{row.portfolio}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>{row.overall_score}%</td>
                      <td style={{ textAlign: 'right' }}>{row.missing_eir}</td>
                      <td style={{ textAlign: 'right' }}>{row.missing_ead}</td>
                      <td style={{ textAlign: 'right' }}>{row.negative_ead}</td>
                      <td style={{ textAlign: 'right' }}>{row.missing_maturity}</td>
                      <td style={{ textAlign: 'right' }}>{row.duplicates}</td>
                      <td style={{ textAlign: 'right' }}>{row.iis_inconsistency}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={getStatusClass(parseFloat(row.overall_score))}>{row.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Data Quality Checks Detail */}
          <div className="data-quality-table-card">
            <div className="card-header">
              <h2>Data Quality Checks Detail</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Check ID</th>
                    <th>Check Name</th>
                    <th>SQL Logic</th>
                    <th style={{ textAlign: 'center' }}>Severity</th>
                    <th style={{ textAlign: 'right' }}>Current Period</th>
                    <th style={{ textAlign: 'right' }}>Prior Period</th>
                    <th style={{ textAlign: 'center' }}>Trend</th>
                  </tr>
                </thead>
                <tbody>
                  {checks?.map((check, idx) => (
                    <tr key={idx}>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{check.check_id}</td>
                      <td style={{ fontWeight: 600 }}>{check.check_name}</td>
                      <td
                        style={{
                          color: 'var(--text-secondary)',
                          fontSize: '0.75rem',
                          fontFamily: 'monospace'
                        }}
                      >
                        {check.sql_logic}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={getSeverityClass(check.severity)}>{check.severity}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>{check.current_period}</td>
                      <td style={{ textAlign: 'right' }}>{check.prior_period}</td>
                      <td style={{ textAlign: 'center' }}>{check.trend}</td>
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

