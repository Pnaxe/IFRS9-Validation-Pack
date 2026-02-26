import { useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { getStageMigrationSummary, getMigrationByPortfolio, getRedFlagExceptions } from '../api/api'
import { formatPercent } from '../utils/format'
import './DataManagement.css'
import './StageMigration.css'

export default function StageMigrationResults() {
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

  const {
    data: summary,
    isLoading: summaryLoading,
    isError: summaryError,
    error: summaryErr
  } = useQuery({
    queryKey: ['stage-migration-summary-results', params],
    queryFn: () => getStageMigrationSummary(params),
    enabled: !!current_period_date
  })

  const {
    data: byPortfolio,
    isLoading: portfolioLoading,
    isError: portfolioError,
    error: portfolioErr
  } = useQuery({
    queryKey: ['migration-by-portfolio-results', params],
    queryFn: () => getMigrationByPortfolio(params),
    enabled: !!current_period_date
  })

  const {
    data: redFlags,
    isLoading: redFlagsLoading,
    isError: redFlagsError,
    error: redFlagsErr
  } = useQuery({
    queryKey: ['red-flags-results', params],
    queryFn: () => getRedFlagExceptions({
      current_period_date: params.current_period_date,
      current_run_key: params.current_run_key
    }),
    enabled: !!current_period_date
  })

  const isLoading = summaryLoading || portfolioLoading || redFlagsLoading
  const isError = summaryError || portfolioError || redFlagsError
  const error = summaryErr || portfolioErr || redFlagsErr

  const hasAnyData =
    (summary && summary.length > 0) ||
    (byPortfolio && byPortfolio.length > 0) ||
    (redFlags && redFlags.length > 0)

  return (
    <div className="stage-migration-page reports-container">
      {/* Header – mirror ECL Movement Results */}
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">Stage Migration – Results</h2>
          <p className="report-subtitle">
            Stage migration summary, movement by portfolio, and red flag exceptions for the selected period.
          </p>
        </div>
        <div className="report-header-right" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Link to="/stage-migration" className="btn-checklist ecl-movement-results-back-btn">
            <ArrowLeft size={16} />
            Back to Stage Migration
          </Link>
        </div>
      </div>

      {/* Applied params info */}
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
        <div className="stage-migration-state">
          No parameters provided. Execute a query on the Stage Migration page and click &quot;Execute&quot;.
        </div>
      ) : isLoading ? (
        <div className="stage-migration-state">Loading results...</div>
      ) : isError ? (
        <div className="ecl-movement-results-error">Failed to load results: {error?.message}</div>
      ) : !hasAnyData ? (
        <div className="stage-migration-state">No stage migration data for the selected parameters.</div>
      ) : (
        <div
          className="report-content-container stage-migration-content"
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            overflow: 'auto',
            minHeight: 0
          }}
        >
          {/* Stage Migration Summary */}
          <div className="stage-migration-table-card">
            <div className="card-header ecl-results-header-blue">
              <h2>Stage Migration Summary</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>From Stage</th>
                    <th>To Stage</th>
                    <th style={{ textAlign: 'right' }}>Count</th>
                    <th style={{ textAlign: 'right' }}>Exposure (EAD)</th>
                    <th style={{ textAlign: 'right' }}>ECL Impact</th>
                    <th style={{ textAlign: 'right' }}>% of Portfolio</th>
                    <th style={{ textAlign: 'center' }}>Red Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {summary?.map((row, idx) => (
                    <tr key={idx}>
                      <td>Stage {row.from_stage || '-'}</td>
                      <td>Stage {row.to_stage || '-'}</td>
                      <td style={{ textAlign: 'right' }}>{row.count}</td>
                      <td style={{ textAlign: 'right' }}>
                        {row.exposure_ead?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {row.ecl_impact?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.pct_of_portfolio)}</td>
                      <td style={{ textAlign: 'center' }}>
                        {row.red_flag && <span className="stage-migration-red-flag-icon" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Migration by Portfolio */}
          <div className="stage-migration-table-card">
            <div className="card-header ecl-results-header-green">
              <h2>Stage Migration by Portfolio</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Portfolio</th>
                    <th style={{ textAlign: 'right' }}>Stage 1 → 2</th>
                    <th style={{ textAlign: 'right' }}>Stage 2 → 3</th>
                    <th style={{ textAlign: 'right' }}>Stage 3 → 2</th>
                    <th style={{ textAlign: 'right' }}>Stage 2 → 1</th>
                    <th style={{ textAlign: 'right' }}>Net Movement</th>
                    <th style={{ textAlign: 'right' }}>ECL Impact</th>
                  </tr>
                </thead>
                <tbody>
                  {byPortfolio?.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{row.portfolio}</td>
                      <td style={{ textAlign: 'right' }}>{row.stage_1_to_2}</td>
                      <td style={{ textAlign: 'right' }}>{row.stage_2_to_3}</td>
                      <td style={{ textAlign: 'right' }}>{row.stage_3_to_2}</td>
                      <td style={{ textAlign: 'right' }}>{row.stage_2_to_1}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>{row.net_movement}</td>
                      <td style={{ textAlign: 'right' }}>
                        {row.ecl_impact?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Red Flag Exceptions */}
          <div className="stage-migration-table-card">
            <div className="card-header ecl-results-header-purple">
              <h2>Red Flag Exceptions</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Exception Type</th>
                    <th style={{ textAlign: 'right' }}>Count</th>
                    <th style={{ textAlign: 'right' }}>Exposure</th>
                    <th>Description</th>
                    <th>Action Required</th>
                  </tr>
                </thead>
                <tbody>
                  {redFlags?.map((flag, idx) => (
                    <tr key={idx} className={flag.count > 10 ? 'stage-migration-red-row' : ''}>
                      <td style={{ fontWeight: 600 }}>{flag.exception_type}</td>
                      <td style={{ textAlign: 'right' }}>{flag.count}</td>
                      <td style={{ textAlign: 'right' }}>
                        {flag.exposure?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{flag.description}</td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{flag.action_required}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

