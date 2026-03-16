import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { format, subMonths } from 'date-fns'
import { getLatestRunContext, getECLAnalysisReport, getDataQualityChecks, getRedFlagExceptions, getValidationRuns } from '../api/api'
import './Dashboard.css'

const fmt = (v) => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function Dashboard() {
  const { data: latestContext, isLoading: ctxLoading } = useQuery({
    queryKey: ['latest-run-context'],
    queryFn: () => getLatestRunContext(),
    retry: false
  })

  const context = useMemo(() => {
    const d = latestContext?.fic_mis_date
    const k = latestContext?.run_key
    if (!d || !k) return null
    return { fic_mis_date: d, run_key: Number(k) || 1 }
  }, [latestContext])

  const priorDate = useMemo(() => {
    if (!context?.fic_mis_date) return null
    return format(subMonths(new Date(context.fic_mis_date), 1), 'yyyy-MM-dd')
  }, [context])

  const { data: analysis, isLoading: analysisLoading } = useQuery({
    queryKey: ['dashboard-ecl-analysis', context],
    queryFn: () =>
      getECLAnalysisReport({
        fic_mis_date: context.fic_mis_date,
        run_key: context.run_key,
        prior_fic_mis_date: priorDate || context.fic_mis_date,
        prior_run_key: context.run_key
      }),
    enabled: !!context
  })

  const { data: dqChecks = [] } = useQuery({
    queryKey: ['dashboard-dq-checks', context, priorDate],
    queryFn: () =>
      getDataQualityChecks({
        current_period_date: context.fic_mis_date,
        prior_period_date: priorDate || context.fic_mis_date,
        current_run_key: context.run_key,
        prior_run_key: context.run_key
      }),
    enabled: !!context
  })

  const { data: redFlags = [] } = useQuery({
    queryKey: ['dashboard-red-flags', context],
    queryFn: () =>
      getRedFlagExceptions({
        current_period_date: context.fic_mis_date,
        current_run_key: context.run_key
      }),
    enabled: !!context
  })

  const { data: runs = [] } = useQuery({
    queryKey: ['dashboard-validation-runs'],
    queryFn: () => getValidationRuns({ limit: 20 }),
    retry: false
  })

  const loading = ctxLoading || analysisLoading

  const openExceptionsBySeverity = useMemo(() => {
    const buckets = { Critical: 0, High: 0, Medium: 0, Low: 0 }
    dqChecks.forEach((c) => {
      const sev = c.severity || 'Low'
      buckets[sev] = (buckets[sev] || 0) + (c.current_period || 0)
    })
    return buckets
  }, [dqChecks])

  const topAlerts = useMemo(() => {
    const dq = dqChecks
      .filter((c) => (c.current_period || 0) > 0)
      .map((c) => ({
        type: 'DQ',
        title: c.check_name,
        count: c.current_period || 0,
        detail: `${c.severity} | ${c.trend}`,
      }))
    const rf = redFlags.map((r) => ({
      type: 'Stage Migration',
      title: r.exception_type,
      count: r.count || 0,
      detail: r.description || '',
    }))
    return [...dq, ...rf].sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 5)
  }, [dqChecks, redFlags])

  if (loading) {
    return (
      <div className="dashboard-layout">
        <div className="dashboard-blue-header">
          <h1 className="dashboard-blue-title">IFRS9 Validation Dashboard</h1>
          <p className="dashboard-blue-subtitle">Loading latest run context and metrics...</p>
        </div>
      </div>
    )
  }

  if (!context) {
    return (
      <div className="dashboard-layout">
        <div className="dashboard-blue-header">
          <h1 className="dashboard-blue-title">IFRS9 Validation Dashboard</h1>
          <p className="dashboard-blue-subtitle">No valid snapshot found. Load source data first.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="dashboard-layout">
      <div className="dashboard-blue-header">
        <div className="dashboard-blue-title-section">
          <h1 className="dashboard-blue-title">IFRS9 Validation Dashboard</h1>
          <p className="dashboard-blue-subtitle">
            Latest run status: FIC MIS Date {context.fic_mis_date} | Run Key {context.run_key}
          </p>
        </div>
      </div>

      <div className="dashboard-stats-grid">
        <div className="dashboard-stat-card">
          <p className="dashboard-stat-label">Total EAD</p>
          <h3 className="dashboard-stat-value">{fmt(analysis?.overall?.ead)}</h3>
        </div>
        <div className="dashboard-stat-card">
          <p className="dashboard-stat-label">Total 12M ECL</p>
          <h3 className="dashboard-stat-value">{fmt(analysis?.overall?.ecl_12m)}</h3>
        </div>
        <div className="dashboard-stat-card">
          <p className="dashboard-stat-label">Total Lifetime ECL</p>
          <h3 className="dashboard-stat-value">{fmt(analysis?.overall?.ecl_lifetime)}</h3>
        </div>
        <div className="dashboard-stat-card">
          <p className="dashboard-stat-label">Accounts</p>
          <h3 className="dashboard-stat-value">{(analysis?.overall?.accounts || 0).toLocaleString('en-US')}</h3>
        </div>
      </div>

      <div className="dashboard-recent-content">
        <div className="dashboard-recent-card">
          <div className="dashboard-recent-header dashboard-recent-header-indigo">
            <h6 className="dashboard-recent-header-title">Open Exceptions by Severity</h6>
          </div>
          <div className="dashboard-recent-list">
            {Object.entries(openExceptionsBySeverity).map(([k, v]) => (
              <div key={k} className="dashboard-recent-item">
                <div className="dashboard-recent-item-content">
                  <div className="dashboard-recent-item-header">
                    <h6 className="dashboard-recent-item-title">{k}</h6>
                    <span className="dashboard-recent-badge dashboard-recent-badge-danger">{v}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="dashboard-recent-card">
          <div className="dashboard-recent-header dashboard-recent-header-teal">
            <h6 className="dashboard-recent-header-title">Top 5 Risk Alerts</h6>
          </div>
          <div className="dashboard-recent-list">
            {topAlerts.length === 0 ? (
              <div className="dashboard-chart-placeholder">No active alerts</div>
            ) : (
              topAlerts.map((a, i) => (
                <div key={`${a.type}-${a.title}-${i}`} className="dashboard-recent-item">
                  <div className="dashboard-recent-item-content">
                    <div className="dashboard-recent-item-header">
                      <h6 className="dashboard-recent-item-title">{a.title}</h6>
                      <span className="dashboard-recent-badge dashboard-recent-badge-warning">{a.count}</span>
                    </div>
                    <div className="dashboard-recent-item-meta">{a.type} | {a.detail}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="dashboard-recent-content">
        <div className="dashboard-recent-card">
          <div className="dashboard-recent-header dashboard-recent-header-teal">
            <h6 className="dashboard-recent-header-title">Quick Report Links</h6>
          </div>
          <div className="dashboard-recent-list">
            <Link to={`/ecl-analysis`} className="dashboard-recent-item">ECL Analysis Report</Link>
            <Link to={`/stage-migration`} className="dashboard-recent-item">Stage Migration Analysis</Link>
            <Link to={`/gl-reconciliation`} className="dashboard-recent-item">GL Reconciliation + Loss Allowance</Link>
            <Link to={`/data-quality`} className="dashboard-recent-item">Data Quality</Link>
            <Link to={`/data-management`} className="dashboard-recent-item">Data Management</Link>
          </div>
        </div>

        <div className="dashboard-recent-card">
          <div className="dashboard-recent-header dashboard-recent-header-indigo">
            <h6 className="dashboard-recent-header-title">Recent Validation Runs</h6>
          </div>
          <div className="dashboard-recent-list">
            {runs.slice(0, 5).map((r) => (
              <div key={r.run_id} className="dashboard-recent-item">
                <div className="dashboard-recent-item-content">
                  <div className="dashboard-recent-item-header">
                    <h6 className="dashboard-recent-item-title">Run {r.run_id}</h6>
                    <span className="dashboard-recent-badge dashboard-recent-badge-success">{r.validation_status}</span>
                  </div>
                  <div className="dashboard-recent-item-meta">
                    FIC MIS Date {r.fic_mis_date} | Run Key {r.run_key}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
