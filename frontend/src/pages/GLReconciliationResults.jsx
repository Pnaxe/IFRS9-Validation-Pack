import { useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { getECLReconciliation, getIISAlignment, getWriteOffMovement, getECLAnalysisReport } from '../api/api'
import { formatPercent } from '../utils/format'
import './DataManagement.css'
import './GLReconciliation.css'

export default function GLReconciliationResults() {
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
    data: eclRecon,
    isLoading: eclLoading,
    isError: eclError,
    error: eclErr
  } = useQuery({
    queryKey: ['ecl-reconciliation-results', params],
    queryFn: () => getECLReconciliation({
      current_period_date: params.current_period_date,
      current_run_key: params.current_run_key
    }),
    enabled: !!current_period_date
  })

  const {
    data: iisAlignment,
    isLoading: iisLoading,
    isError: iisError,
    error: iisErr
  } = useQuery({
    queryKey: ['iis-alignment-results', params],
    queryFn: () => getIISAlignment({
      current_period_date: params.current_period_date,
      current_run_key: params.current_run_key
    }),
    enabled: !!current_period_date
  })

  const {
    data: writeOffs,
    isLoading: woLoading,
    isError: woError,
    error: woErr
  } = useQuery({
    queryKey: ['writeoff-movement-results', params],
    queryFn: () => getWriteOffMovement(params),
    enabled: !!current_period_date
  })

  const {
    data: lossAllowanceData,
    isLoading: laLoading,
    isError: laError,
    error: laErr
  } = useQuery({
    queryKey: ['loss-allowance-results', params],
    queryFn: () =>
      getECLAnalysisReport({
        fic_mis_date: params.current_period_date,
        run_key: params.current_run_key,
        prior_fic_mis_date: params.prior_period_date,
        prior_run_key: params.prior_run_key
      }),
    enabled: !!current_period_date
  })

  const isLoading = eclLoading || iisLoading || woLoading || laLoading
  const isError = eclError || iisError || woError || laError
  const error = eclErr || iisErr || woErr || laErr

  const fmt = (v) =>
    Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  return (
    <div className="gl-reconciliation-page reports-container">
      {/* Header – results view */}
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">GL & Finance Reconciliation – Results</h2>
          <p className="report-subtitle">
            ECL vs GL reconciliation, Interest in Suspense alignment and write-off movement for the selected run.
          </p>
        </div>
        <div className="report-header-right" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Link to="/gl-reconciliation" className="btn-checklist ecl-movement-results-back-btn">
            <ArrowLeft size={16} />
            Back to GL Reconciliation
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
        <div className="gl-reconciliation-state">
          No parameters provided. Execute from the GL Reconciliation page to view results.
        </div>
      ) : isLoading ? (
        <div className="gl-reconciliation-state">Loading results...</div>
      ) : isError ? (
        <div className="ecl-movement-results-error">Failed to load results: {error?.message}</div>
      ) : (
        <>
          {/* ECL Reconciliation */}
          <div className="gl-reconciliation-table-card">
            <div className="card-header">
              <h2>ECL vs GL Reconciliation</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Portfolio</th>
                    <th style={{ textAlign: 'right' }}>Model ECL (Lifetime)</th>
                    <th style={{ textAlign: 'right' }}>GL Posted ECL</th>
                    <th style={{ textAlign: 'right' }}>Variance</th>
                    <th style={{ textAlign: 'right' }}>Variance %</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {eclRecon?.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{row.portfolio}</td>
                      <td style={{ textAlign: 'right' }}>
                        {row.model_ecl_lifetime?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {row.gl_ecl_posted?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {row.variance?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.variance_pct)}</td>
                      <td style={{ textAlign: 'center' }}>{row.status}</td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{row.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* IIS Alignment */}
          <div className="gl-reconciliation-table-card">
            <div className="card-header">
              <h2>Interest in Suspense Alignment</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Portfolio</th>
                    <th style={{ textAlign: 'right' }}>Model IIS</th>
                    <th style={{ textAlign: 'right' }}>GL IIS</th>
                    <th style={{ textAlign: 'right' }}>Variance</th>
                    <th style={{ textAlign: 'right' }}>Variance %</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {iisAlignment?.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{row.portfolio}</td>
                      <td style={{ textAlign: 'right' }}>
                        {row.model_iis?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {row.gl_iis?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {row.variance?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(row.variance_pct)}</td>
                      <td style={{ textAlign: 'center' }}>{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Write-off Movement */}
          <div className="gl-reconciliation-table-card">
            <div className="card-header">
              <h2>Write-off Movement Check</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th style={{ textAlign: 'right' }}>Write-offs (Model)</th>
                    <th style={{ textAlign: 'right' }}>Write-offs (GL)</th>
                    <th style={{ textAlign: 'right' }}>Variance</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {writeOffs?.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{row.period}</td>
                      <td style={{ textAlign: 'right' }}>
                        {row.writeoffs_model?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {row.writeoffs_gl?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {row.variance?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'center' }}>{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Loss Allowance Movement (IFRS 7 style) */}
          <div className="gl-reconciliation-table-card">
            <div className="card-header">
              <h2>Loss Allowance Movement</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Component</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td>Opening allowance</td><td style={{ textAlign: 'right' }}>{fmt(lossAllowanceData?.loss_allowance?.opening_allowance)}</td></tr>
                  <tr><td>New assets</td><td style={{ textAlign: 'right' }}>{fmt(lossAllowanceData?.loss_allowance?.new_assets)}</td></tr>
                  <tr><td>Stage transfer up</td><td style={{ textAlign: 'right' }}>{fmt(lossAllowanceData?.loss_allowance?.stage_transfer_up)}</td></tr>
                  <tr><td>Stage transfer down</td><td style={{ textAlign: 'right' }}>{fmt(lossAllowanceData?.loss_allowance?.stage_transfer_down)}</td></tr>
                  <tr><td>Derecognized assets</td><td style={{ textAlign: 'right' }}>{fmt(lossAllowanceData?.loss_allowance?.derecognized_assets)}</td></tr>
                  <tr><td>ECL increases</td><td style={{ textAlign: 'right' }}>{fmt(lossAllowanceData?.loss_allowance?.ecl_increases)}</td></tr>
                  <tr><td>ECL decreases</td><td style={{ textAlign: 'right' }}>{fmt(lossAllowanceData?.loss_allowance?.ecl_decreases)}</td></tr>
                  <tr><td><strong>Closing allowance</strong></td><td style={{ textAlign: 'right' }}><strong>{fmt(lossAllowanceData?.loss_allowance?.closing_allowance)}</strong></td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
