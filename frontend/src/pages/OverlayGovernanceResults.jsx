import { useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { getOverlaySummary, getDirectionalConsistency } from '../api/api'
import './DataManagement.css'
import './OverlayGovernance.css'

export default function OverlayGovernanceResults() {
  const [searchParams] = useSearchParams()
  const current_period_date = searchParams.get('current_period_date') || ''
  const current_run_key = searchParams.get('current_run_key') || '1'
  const [selectedOverlay, setSelectedOverlay] = useState(null)

  const params = {
    current_period_date,
    current_run_key: Number(current_run_key) || 1
  }

  const {
    data: overlaySummary,
    isLoading: summaryLoading,
    isError: summaryError,
    error: summaryErr
  } = useQuery({
    queryKey: ['overlay-summary-results', params],
    queryFn: () => getOverlaySummary(params),
    enabled: !!current_period_date
  })

  const {
    data: consistency,
    isLoading: consistencyLoading,
    isError: consistencyError,
    error: consistencyErr
  } = useQuery({
    queryKey: ['directional-consistency-results', params],
    queryFn: () => getDirectionalConsistency(params),
    enabled: !!current_period_date
  })

  const isLoading = summaryLoading || consistencyLoading
  const isError = summaryError || consistencyError
  const error = summaryErr || consistencyErr

  const getDirectionClass = (direction) =>
    direction === 'Increase' ? 'overlay-governance-badge overlay-governance-badge-increase' : 'overlay-governance-badge overlay-governance-badge-decrease'

  const getStatusClass = (status) =>
    status?.includes('Approved') ? 'overlay-governance-badge overlay-governance-badge-approved' : 'overlay-governance-badge overlay-governance-badge-pending'

  const getConsistencyStatusClass = (status) =>
    status?.includes('Pass') ? 'overlay-governance-badge overlay-governance-badge-pass' : 'overlay-governance-badge overlay-governance-badge-fail'

  return (
    <div className="overlay-governance-page reports-container">
      {/* Header – results view */}
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">Overlay Governance – Results</h2>
          <p className="report-subtitle">
            Overlay summary and directional consistency check for the selected run.
          </p>
        </div>
        <div className="report-header-right" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Link to="/overlay-governance" className="btn-checklist ecl-movement-results-back-btn">
            <ArrowLeft size={16} />
            Back to Overlay Governance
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
                <strong>Run Key:</strong> {current_run_key}
              </span>
            </div>
          </div>
        </div>
      )}

      {!current_period_date ? (
        <div className="overlay-governance-state">
          No parameters provided. Execute from the Overlay Governance page to view results.
        </div>
      ) : isLoading ? (
        <div className="overlay-governance-state">Loading results...</div>
      ) : isError ? (
        <div className="ecl-movement-results-error">Failed to load results: {error?.message}</div>
      ) : (
        <>
          {/* Overlay Summary */}
          <div className="overlay-governance-table-card">
            <div className="card-header">
              <h2>Overlay Summary</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Overlay ID</th>
                    <th>Overlay Name</th>
                    <th>Business Rationale</th>
                    <th>Portfolio Affected</th>
                    <th style={{ textAlign: 'right' }}>ECL Impact</th>
                    <th style={{ textAlign: 'center' }}>Direction</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {overlaySummary?.map((overlay, idx) => (
                    <tr
                      key={idx}
                      className={`overlay-governance-row-clickable ${selectedOverlay === overlay.overlay_id ? 'overlay-governance-row-selected' : ''}`}
                      onClick={() => setSelectedOverlay(overlay.overlay_id)}
                    >
                      <td style={{ fontFamily: 'monospace', fontSize: '0.75rem', fontWeight: 600 }}>{overlay.overlay_id}</td>
                      <td>{overlay.overlay_name}</td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{overlay.business_rationale}</td>
                      <td>{overlay.portfolio_affected}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {overlay.ecl_impact?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={getDirectionClass(overlay.direction)}>{overlay.direction}</span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={getStatusClass(overlay.status)}>{overlay.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Directional Consistency Check */}
          <div className="overlay-governance-table-card">
            <div className="card-header">
              <h2>Overlay Directional Consistency Check</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Overlay ID</th>
                    <th style={{ textAlign: 'center' }}>Expected Direction</th>
                    <th style={{ textAlign: 'center' }}>Actual Direction</th>
                    <th style={{ textAlign: 'center' }}>Consistency</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {consistency?.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{row.overlay_id}</td>
                      <td style={{ textAlign: 'center' }}>{row.expected_direction}</td>
                      <td style={{ textAlign: 'center' }}>{row.actual_direction}</td>
                      <td style={{ textAlign: 'center' }}>{row.consistency}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={getConsistencyStatusClass(row.status)}>{row.status}</span>
                      </td>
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
