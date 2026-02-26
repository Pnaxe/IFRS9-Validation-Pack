import { useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download } from 'lucide-react'
import { getECLMovementBridge, getMovementComponents } from '../api/api'
import { WaterfallChart } from '../components/charts/WaterfallChart'
import { formatPercent } from '../utils/format'
import './DataManagement.css'
import './StageMigration.css'
import './ECLMovementResults.css'

export default function ECLMovementResults() {
  const [searchParams] = useSearchParams()
  const current_period_date = searchParams.get('current_period_date') || ''
  const prior_period_date = searchParams.get('prior_period_date') || ''
  const current_run_key = searchParams.get('current_run_key') || '1'
  const prior_run_key = searchParams.get('prior_run_key') || '1'
  const file_id = searchParams.get('file_id') || ''

  const params = {
    current_period_date,
    prior_period_date,
    current_run_key: Number(current_run_key) || 1,
    prior_run_key: Number(prior_run_key) || 1,
    ...(file_id ? { file_id: Number(file_id) } : {})
  }

  const { data: bridgeData, isLoading, isError, error } = useQuery({
    queryKey: ['ecl-movement-bridge-results', params],
    queryFn: () => getECLMovementBridge(params),
    enabled: !!current_period_date
  })

  const { data: componentsData } = useQuery({
    queryKey: ['ecl-movement-components-results', params],
    queryFn: () => getMovementComponents(params),
    enabled: !!bridgeData?.length
  })

  const hasData = bridgeData && bridgeData.length > 0

  const handleDownload = () => {
    if (!bridgeData?.length) return
    const headers = ['Component', 'Current Period', 'Prior Period', 'Variance', 'Variance %', 'Notes']
    const rows = bridgeData.map((r) => [
      r.component || '',
      r.current_period ?? '',
      r.prior_period ?? '',
      r.variance ?? '',
      r.variance_pct ?? '',
      r.notes || ''
    ])
    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
    ].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ECL-Movement-Bridge-${current_period_date}-${prior_period_date}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="ecl-movement-results-page reports-container">
      {/* Header – match Stage Migration */}
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">ECL Movement Bridge – Results</h2>
          <p className="report-subtitle">
            Opening ECL → Closing ECL movement, stage migration, new business, derecognition, and parameter impacts for the selected period.
          </p>
        </div>
        <div className="report-header-right" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {hasData && (
            <button
              type="button"
              onClick={handleDownload}
              className="btn-checklist ecl-movement-download-btn"
            >
              <Download size={16} />
              Download Report
            </button>
          )}
          <Link to="/ecl-movement" className="btn-checklist ecl-movement-results-back-btn">
            <ArrowLeft size={16} />
            Back to ECL Movement Bridge
          </Link>
        </div>
      </div>

      {/* Applied params info – like filters bar */}
      {current_period_date && (
        <div className="filters-container" style={{ flexShrink: 0 }}>
          <div className="report-filters">
            <div className="ecl-movement-results-params">
              <span className="ecl-movement-results-param">
                <strong>Current Period:</strong> {current_period_date}
              </span>
              <span className="ecl-movement-results-param">
                <strong>Prior Period:</strong> {prior_period_date}
              </span>
              {file_id && (
                <span className="ecl-movement-results-param">
                  <strong>File ID:</strong> {file_id}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {!current_period_date ? (
        <div className="stage-migration-state">
          No parameters provided. Execute a query on the ECL Movement Bridge page and click "View results".
        </div>
      ) : isLoading ? (
        <div className="ecl-results-skeleton">
          <div className="stage-migration-table-card ecl-skeleton-card">
            <div className="card-header ecl-results-header-blue">
              <div className="skeleton skeleton-title" style={{ width: 220, height: 20 }} />
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th><div className="skeleton skeleton-cell" style={{ width: 100 }} /></th>
                    <th><div className="skeleton skeleton-cell" style={{ width: 90 }} /></th>
                    <th><div className="skeleton skeleton-cell" style={{ width: 80 }} /></th>
                    <th><div className="skeleton skeleton-cell" style={{ width: 70 }} /></th>
                    <th><div className="skeleton skeleton-cell" style={{ width: 60 }} /></th>
                    <th><div className="skeleton skeleton-cell" style={{ width: 80 }} /></th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <tr key={i}>
                      <td><div className="skeleton skeleton-cell" style={{ width: i === 1 ? 140 : 120 }} /></td>
                      <td><div className="skeleton skeleton-cell" style={{ width: 90 }} /></td>
                      <td><div className="skeleton skeleton-cell" style={{ width: 90 }} /></td>
                      <td><div className="skeleton skeleton-cell" style={{ width: 80 }} /></td>
                      <td><div className="skeleton skeleton-cell" style={{ width: 50 }} /></td>
                      <td><div className="skeleton skeleton-cell" style={{ width: 100 }} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="stage-migration-table-card ecl-skeleton-card">
            <div className="card-header ecl-results-header-green">
              <div className="skeleton skeleton-title" style={{ width: 180, height: 20 }} />
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th><div className="skeleton skeleton-cell" style={{ width: 100 }} /></th>
                    <th><div className="skeleton skeleton-cell" style={{ width: 80 }} /></th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <tr key={i}>
                      <td><div className="skeleton skeleton-cell" style={{ width: 120 }} /></td>
                      <td><div className="skeleton skeleton-cell" style={{ width: 90 }} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="stage-migration-table-card ecl-skeleton-card">
            <div className="card-header ecl-results-header-purple">
              <div className="skeleton skeleton-title" style={{ width: 200, height: 20 }} />
            </div>
            <div className="ecl-skeleton-chart">
              <div className="skeleton skeleton-chart-bar" style={{ height: 80, width: '12%' }} />
              <div className="skeleton skeleton-chart-bar" style={{ height: 120, width: '12%' }} />
              <div className="skeleton skeleton-chart-bar" style={{ height: 60, width: '12%' }} />
              <div className="skeleton skeleton-chart-bar" style={{ height: 100, width: '12%' }} />
              <div className="skeleton skeleton-chart-bar" style={{ height: 90, width: '12%' }} />
              <div className="skeleton skeleton-chart-bar" style={{ height: 140, width: '12%' }} />
            </div>
          </div>
          <div className="stage-migration-table-card ecl-skeleton-card ecl-movement-report-footer">
            <div className="card-header ecl-results-header-amber">
              <div className="skeleton skeleton-title" style={{ width: 160, height: 20 }} />
            </div>
            <div className="ecl-skeleton-summary">
              <div className="skeleton skeleton-line" style={{ width: '100%' }} />
              <div className="skeleton skeleton-line" style={{ width: '95%' }} />
              <div className="skeleton skeleton-line" style={{ width: '88%' }} />
              <div className="skeleton skeleton-line" style={{ width: '70%' }} />
              <div className="skeleton skeleton-line" style={{ width: '92%' }} />
              <div className="skeleton skeleton-line" style={{ width: '65%' }} />
            </div>
          </div>
        </div>
      ) : isError ? (
        <div className="ecl-movement-results-error">Failed to load results: {error?.message}</div>
      ) : !hasData ? (
        <div className="stage-migration-state">No bridge data for the selected parameters.</div>
      ) : (
        <>
          {/* ECL Movement Bridge Table – card like Stage Migration */}
          <div className="stage-migration-table-card">
            <div className="card-header ecl-results-header-blue">
              <h2>ECL Movement Bridge</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Component</th>
                    <th style={{ textAlign: 'right' }}>Current Period</th>
                    <th style={{ textAlign: 'right' }}>Prior Period</th>
                    <th style={{ textAlign: 'right' }}>Variance</th>
                    <th style={{ textAlign: 'right' }}>Variance %</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {bridgeData.map((row, idx) => (
                    <tr
                      key={idx}
                      className={
                        row.component === 'Closing ECL'
                          ? 'row-closing-ecl'
                          : row.component === 'Opening ECL'
                            ? 'row-opening-ecl'
                            : ''
                      }
                    >
                      <td style={{ fontWeight: row.component === 'Closing ECL' ? 600 : 500 }}>
                        {row.indent ? <span style={{ display: 'inline-block', width: 24 }} /> : null}
                        {row.component}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {row.current_period != null
                          ? Number(row.current_period).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                          : '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {row.prior_period != null
                          ? Number(row.prior_period).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                          : '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {row.variance != null
                          ? Number(row.variance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                          : '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.variance_pct)}</td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{row.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Movement Summary – card like Stage Migration */}
          {componentsData && typeof componentsData === 'object' && (
            <div className="stage-migration-table-card">
              <div className="card-header ecl-results-header-green">
                <h2>Movement Summary</h2>
              </div>
              <div className="table-wrap">
                <table className="ecl-table">
                  <thead>
                    <tr>
                      <th>Component</th>
                      <th style={{ textAlign: 'right' }}>Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { key: 'opening_ecl', label: 'Opening ECL' },
                      { key: 'stage_migration', label: 'Stage migration' },
                      { key: 'new_business', label: 'New business' },
                      { key: 'derecognition', label: 'Derecognition' },
                      { key: 'parameter_changes', label: 'Parameter changes' },
                      { key: 'closing_ecl', label: 'Closing ECL' }
                    ].map(({ key, label }) => (
                      <tr key={key}>
                        <td style={{ fontWeight: 500 }}>{label}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>
                          {componentsData[key] != null
                            ? Number(componentsData[key]).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                            : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ECL Movement Waterfall – card like Stage Migration */}
          <div className="stage-migration-table-card">
            <div className="card-header ecl-results-header-purple">
              <h2>ECL Movement Waterfall</h2>
            </div>
            <div style={{ padding: '20px' }}>
              <WaterfallChart data={bridgeData} />
            </div>
          </div>

          {/* Report Summary */}
          <div className="stage-migration-table-card ecl-movement-report-footer">
            <div className="card-header ecl-results-header-amber">
              <h2>Report Summary</h2>
            </div>
            <div className="ecl-movement-report-explanation">
              <p>
                <strong>ECL Movement Bridge</strong> reconciles the movement from Opening ECL to Closing ECL for the selected period. 
                It shows how the portfolio&apos;s Expected Credit Loss (ECL) has changed between the prior and current period.
              </p>
              <p>
                <strong>Key components:</strong> Stage migration reflects movements between IFRS 9 stages (1, 2, 3). 
                New business and derecognition capture portfolio changes. Parameter changes show the impact of PD, LGD, or EAD updates.
              </p>
              <p>
                <strong>Use:</strong> This report supports audit trails, EXCO reporting, and validation of ECL calculations. 
                The waterfall chart visualises the net movement from opening to closing ECL.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
