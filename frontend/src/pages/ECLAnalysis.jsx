import { useMemo, useState, forwardRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { Calendar, Play, Sparkles, BarChart3 } from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend
} from 'recharts'
import { getECLAnalysisReport, getECLDimRuns } from '../api/api'
import './DataManagement.css'
import './StageMigration.css'

const DateInputWithIcon = forwardRef(({ value, onClick }, ref) => (
  <div className="date-input-with-icon">
    <input ref={ref} value={value} onClick={onClick} readOnly className="filter-input" />
    <Calendar size={16} className="date-input-icon" onClick={onClick} aria-hidden />
  </div>
))

DateInputWithIcon.displayName = 'DateInputWithIcon'

const CHART_COLORS = ['#1d4ed8', '#60a5fa', '#0f766e', '#f59e0b', '#dc2626', '#7c3aed', '#14b8a6', '#f97316']

const fmt = (v) =>
  Number(v || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })

const shortFmt = (v) => {
  const n = Number(v || 0)
  if (Math.abs(n) >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return n.toFixed(0)
}

function ChartCard({ title, children }) {
  return (
    <div style={{ border: '1px solid var(--border-color)', borderRadius: 6, padding: 8 }}>
      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
        {title}
      </div>
      {children}
    </div>
  )
}

function BreakdownSection({ title, rows = [], showGraphs }) {
  if (!rows.length) return null

  const tableRows = [...rows].sort((a, b) => Number(b.ecl_lifetime || 0) - Number(a.ecl_lifetime || 0))
  const topRows = tableRows.slice(0, 8).map((r) => ({
    name: r.name,
    accounts: Number(r.accounts || 0),
    ead: Number(r.ead || 0),
    ecl: Number(r.ecl_lifetime || 0)
  }))

  return (
    <div className="stage-migration-table-card">
      <div className="card-header">
        <h2>{title}</h2>
      </div>

      <div className="table-wrap" style={{ borderTop: '1px solid var(--border-color)' }}>
        <table className="ecl-table">
          <thead>
            <tr>
              <th>Name</th>
              <th style={{ textAlign: 'right' }}>Accounts</th>
              <th style={{ textAlign: 'right' }}>EAD</th>
              <th style={{ textAlign: 'right' }}>Lifetime ECL</th>
            </tr>
          </thead>
          <tbody>
            {tableRows.map((r, i) => (
              <tr key={`${title}-${r.name}-${i}`}>
                <td>{r.name || '-'}</td>
                <td style={{ textAlign: 'right' }}>{r.accounts || 0}</td>
                <td style={{ textAlign: 'right' }}>{fmt(r.ead)}</td>
                <td style={{ textAlign: 'right' }}>{fmt(r.ecl_lifetime)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showGraphs && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 12,
            padding: 12
          }}
        >
          <ChartCard title="Top 8 by Lifetime ECL">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={topRows} margin={{ top: 8, right: 12, left: 0, bottom: 70 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis
                  dataKey="name"
                  angle={-35}
                  textAnchor="end"
                  interval={0}
                  height={80}
                  tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                />
                <YAxis tickFormatter={shortFmt} tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  formatter={(value, name) => [fmt(value), name === 'ead' ? 'EAD' : 'Lifetime ECL']}
                  contentStyle={{
                    background: 'var(--card-bg)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 8
                  }}
                />
                <Legend />
                <Bar dataKey="ead" name="EAD" fill="#60a5fa" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ecl" name="Lifetime ECL" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Lifetime ECL Share">
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={topRows}
                  dataKey="ecl"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={2}
                >
                  {topRows.map((entry, index) => (
                    <Cell key={`${entry.name}-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => fmt(value)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}
    </div>
  )
}

function ExposureSection({ rows = [], showGraphs }) {
  if (!rows.length) return null

  const topRows = rows.slice(0, 10).map((r) => ({
    account: r.account_number,
    ead: Number(r.ead || 0),
    ecl: Number(r.ecl_lifetime || 0)
  }))

  return (
    <div className="stage-migration-table-card">
      <div className="card-header">
        <h2>Top Largest Exposures</h2>
      </div>
      <div className="table-wrap">
        <table className="ecl-table">
          <thead>
            <tr>
              <th>Account</th>
              <th>Customer</th>
              <th>Currency</th>
              <th>Stage</th>
              <th style={{ textAlign: 'right' }}>EAD</th>
              <th style={{ textAlign: 'right' }}>Lifetime ECL</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${r.account_number}-${i}`}>
                <td>{r.account_number}</td>
                <td>{r.customer_name}</td>
                <td>{r.currency || '-'}</td>
                <td>{r.stage || '-'}</td>
                <td style={{ textAlign: 'right' }}>{fmt(r.ead)}</td>
                <td style={{ textAlign: 'right' }}>{fmt(r.ecl_lifetime)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showGraphs && (
        <div style={{ padding: 12 }}>
          <ChartCard title="Top Exposure Trend">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={topRows} margin={{ top: 8, right: 12, left: 0, bottom: 35 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="account" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <YAxis tickFormatter={shortFmt} tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip formatter={(value, name) => [fmt(value), name === 'ead' ? 'EAD' : 'Lifetime ECL']} />
                <Legend />
                <Line type="monotone" dataKey="ead" name="EAD" stroke="#60a5fa" strokeWidth={3} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ecl" name="Lifetime ECL" stroke="#1d4ed8" strokeWidth={3} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}
    </div>
  )
}

export default function ECLAnalysis() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [ficMisDate, setFicMisDate] = useState(new Date())
  const [runKey, setRunKey] = useState(1)
  const [applied, setApplied] = useState(null)
  const [aiQuestion, setAiQuestion] = useState('')
  const [showGraphs, setShowGraphs] = useState(false)

  const activeTab = (() => {
    const t = searchParams.get('tab') || 'analysis'
    return t === 'dimRuns' ? 'dimRuns' : 'analysis'
  })()

  const params = applied
    ? {
        fic_mis_date: format(applied.ficMisDate, 'yyyy-MM-dd'),
        run_key: applied.runKey
      }
    : null

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['ecl-analysis-main-report', params],
    queryFn: () => getECLAnalysisReport(params),
    enabled: !!params && activeTab === 'analysis'
  })

  const {
    data: dimRuns = [],
    isLoading: dimRunsLoading,
    isError: dimRunsError,
    error: dimRunsErr
  } = useQuery({
    queryKey: ['ecl-analysis-dim-runs'],
    queryFn: () => getECLDimRuns({ limit: 200 }),
    staleTime: 60_000
  })

  const execute = () => {
    setApplied({ ficMisDate, runKey: Number(runKey) || 1 })
  }

  const openAIReportPage = () => {
    const dateValue = format(ficMisDate, 'yyyy-MM-dd')
    const keyValue = Number(runKey) || 1
    const q = new URLSearchParams({
      fic_mis_date: dateValue,
      run_key: String(keyValue)
    })
    if (aiQuestion.trim()) q.set('prompt', aiQuestion.trim())
    navigate(`/ecl-analysis/ai-report?${q.toString()}`)
  }

  const overallChartRows = useMemo(() => {
    if (!data?.overall) return []
    return [
      { name: 'Carrying Amount', value: Number(data.overall.carrying_amount || 0) },
      { name: 'EAD', value: Number(data.overall.ead || 0) },
      { name: '12M ECL', value: Number(data.overall.ecl_12m || 0) },
      { name: 'Lifetime ECL', value: Number(data.overall.ecl_lifetime || 0) }
    ]
  }, [data])

  return (
    <div className="reports-container" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: '100%', overflow: 'auto' }}>
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">ECL Analysis Report</h2>
          <p className="report-subtitle">
            Main risk summary report with tables first, embedded currency exposure, and optional visual analysis.
          </p>
        </div>
        <div className="report-header-right" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="filter-group">
            <label className="filter-label">FIC MIS Date:</label>
            <DatePicker selected={ficMisDate} onChange={setFicMisDate} dateFormat="yyyy-MM-dd" customInput={<DateInputWithIcon />} />
          </div>
          <div className="filter-group">
            <label className="filter-label">Run Key:</label>
            <input type="number" min={1} value={runKey} onChange={(e) => setRunKey(e.target.value)} className="filter-input" style={{ width: 90 }} />
          </div>
          <button type="button" onClick={execute} className="btn-checklist">
            <Play size={16} />
            Execute
          </button>
          <button
            type="button"
            className="btn-checklist"
            style={{
              background: showGraphs ? '#0f766e' : undefined,
              borderColor: showGraphs ? '#0f766e' : undefined
            }}
            onClick={() => setShowGraphs((prev) => !prev)}
          >
            <BarChart3 size={16} />
            {showGraphs ? 'Hide Graphs' : 'Show Graphs'}
          </button>
        </div>
      </div>

      {activeTab === 'analysis' && (
        <>
          <div className="stage-migration-table-card" style={{ marginBottom: 0 }}>
            <div className="card-header">
              <h2>AI Chatbot</h2>
            </div>
            <div style={{ padding: 12, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                className="filter-input"
                style={{ flex: '1 1 520px', minWidth: 280 }}
                placeholder="Ask AI what to analyze for the selected ECL run (optional)"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') openAIReportPage()
                }}
              />
              <button type="button" className="btn-checklist" onClick={openAIReportPage}>
                <Sparkles size={16} />
                Run AI Analysis
              </button>
            </div>
          </div>

          {!applied ? (
            <div className="stage-migration-state">Set FIC MIS date + run key and click Execute.</div>
          ) : isLoading ? (
            <div className="stage-migration-state">Loading report...</div>
          ) : isError ? (
            <div className="stage-migration-state" style={{ color: '#dc2626' }}>Failed to load report: {error?.message}</div>
          ) : (
            <div style={{ overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 12 }}>
              <div className="stage-migration-table-card">
                <div className="card-header"><h2>Overall Totals</h2></div>
                <div className="table-wrap">
                  <table className="ecl-table">
                    <thead>
                      <tr>
                        <th>Accounts</th>
                        <th style={{ textAlign: 'right' }}>Carrying Amount</th>
                        <th style={{ textAlign: 'right' }}>EAD</th>
                        <th style={{ textAlign: 'right' }}>12M ECL</th>
                        <th style={{ textAlign: 'right' }}>Lifetime ECL</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>{data.overall.accounts}</td>
                        <td style={{ textAlign: 'right' }}>{fmt(data.overall.carrying_amount)}</td>
                        <td style={{ textAlign: 'right' }}>{fmt(data.overall.ead)}</td>
                        <td style={{ textAlign: 'right' }}>{fmt(data.overall.ecl_12m)}</td>
                        <td style={{ textAlign: 'right' }}>{fmt(data.overall.ecl_lifetime)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {showGraphs && (
                  <div style={{ padding: 12 }}>
                    <ChartCard title="Overall Exposure Mix">
                      <ResponsiveContainer width="100%" height={320}>
                        <BarChart data={overallChartRows} margin={{ top: 8, right: 12, left: 0, bottom: 35 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                          <YAxis tickFormatter={shortFmt} tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                          <Tooltip formatter={(value) => fmt(value)} />
                          <Bar dataKey="value" fill="#1d4ed8" radius={[4, 4, 0, 0]}>
                            {overallChartRows.map((entry, index) => (
                              <Cell key={`${entry.name}-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartCard>
                  </div>
                )}
              </div>

              <div className="stage-migration-table-card">
                <div className="card-header"><h2>EAD vs EOP Quick Check</h2></div>
                <div className="table-wrap">
                  <table className="ecl-table">
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'right' }}>Total EOP</th>
                        <th style={{ textAlign: 'right' }}>Total EAD</th>
                        <th style={{ textAlign: 'right' }}>Total Variance</th>
                        <th style={{ textAlign: 'right' }}>Variance %</th>
                        <th>EAD {'>'} EOP</th>
                        <th>EOP {'>'} EAD</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ textAlign: 'right' }}>{fmt(data.ead_vs_eop?.total_carrying_amount)}</td>
                        <td style={{ textAlign: 'right' }}>{fmt(data.ead_vs_eop?.total_ead)}</td>
                        <td style={{ textAlign: 'right' }}>{fmt(data.ead_vs_eop?.total_variance)}</td>
                        <td style={{ textAlign: 'right' }}>{fmt(data.ead_vs_eop?.variance_pct)}%</td>
                        <td>{data.ead_vs_eop?.ead_higher_accounts || 0}</td>
                        <td>{data.ead_vs_eop?.eop_higher_accounts || 0}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <BreakdownSection title="Currency Exposure" rows={data.currency_exposure || data.by_currency || []} showGraphs={showGraphs} />
              <BreakdownSection title="Current Stage Breakdown" rows={data.by_stage || []} showGraphs={showGraphs} />
              <BreakdownSection title="Segment Breakdown" rows={data.by_segment || []} showGraphs={showGraphs} />
              <BreakdownSection title="Portfolio Breakdown" rows={data.by_portfolio || []} showGraphs={showGraphs} />
              <BreakdownSection title="Delinquency Breakdown" rows={data.by_delinquency || []} showGraphs={showGraphs} />
              <ExposureSection rows={data.top_exposures || []} showGraphs={showGraphs} />
            </div>
          )}
        </>
      )}

      {activeTab === 'dimRuns' && (
        <div className="stage-migration-table-card">
          <div className="card-header">
            <h2>Dim Run ECLs</h2>
          </div>
          <div className="table-wrap">
            <table className="ecl-table">
              <thead>
                <tr>
                  <th>Run Date</th>
                  <th style={{ textAlign: 'right' }}>Run Key</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {dimRunsLoading ? (
                  <tr>
                    <td colSpan={4} style={{ padding: '12px' }}>Loading dim runs...</td>
                  </tr>
                ) : dimRunsError ? (
                  <tr>
                    <td colSpan={4} style={{ padding: '12px', color: '#dc2626' }}>
                      {dimRunsErr?.message || 'Failed to load DimRun ECLs.'}
                    </td>
                  </tr>
                ) : !Array.isArray(dimRuns) || dimRuns.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ padding: '12px' }}>No dim_run entries found.</td>
                  </tr>
                ) : (
                  dimRuns.map((r, idx) => (
                    <tr key={`${r.date}-${r.run_key}-${idx}`}>
                      <td>{r.date}</td>
                      <td style={{ textAlign: 'right' }}>{r.run_key}</td>
                      <td>{r.status}</td>
                      <td>
                        <button
                          type="button"
                          className="btn-checklist"
                          style={{ fontSize: '0.7rem', padding: '4px 8px' }}
                          onClick={() => {
                            const d = new Date(r.date)
                            if (!Number.isNaN(d.getTime())) {
                              setFicMisDate(d)
                            }
                            setRunKey(r.run_key)
                            setApplied({ ficMisDate: new Date(r.date), runKey: Number(r.run_key) || 1 })
                            navigate('/ecl-analysis?tab=analysis')
                          }}
                        >
                          Load in analysis
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
