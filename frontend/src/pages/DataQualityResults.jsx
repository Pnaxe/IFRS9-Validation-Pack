import { useMemo, useState, forwardRef, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { ArrowLeft } from 'lucide-react'
import { Calendar, Play } from 'lucide-react'
import { getDataQualityScorecard, getDataQualityChecks, runDataQualitySourceRules, getDataQualitySourceDates } from '../api/api'
import './DataManagement.css'
import './DataQuality.css'

const DateInputWithIcon = forwardRef(({ value, onClick, onChange, ...props }, ref) => (
  <div className="date-input-with-icon">
    <input
      ref={ref}
      value={value}
      onClick={onClick}
      onChange={onChange}
      readOnly
      className="filter-input"
      {...props}
    />
    <Calendar size={16} className="date-input-icon" onClick={onClick} aria-hidden />
  </div>
))

export default function DataQualityResults() {
  const [searchParams] = useSearchParams()
  const current_period_date = searchParams.get('current_period_date') || ''
  const prior_period_date = searchParams.get('prior_period_date') || ''
  const current_run_key = searchParams.get('current_run_key') || '1'
  const prior_run_key = searchParams.get('prior_run_key') || '1'

  const [sourceRulesDate, setSourceRulesDate] = useState(() => {
    if (!current_period_date) return null
    const d = new Date(current_period_date)
    return Number.isNaN(d.getTime()) ? null : d
  })
  const [expandedIssueKey, setExpandedIssueKey] = useState(null)

  const params = {
    current_period_date,
    prior_period_date,
    current_run_key: Number(current_run_key) || 1,
    prior_run_key: Number(prior_run_key) || 1
  }

  const sourceRulesMutation = useMutation({
    mutationFn: ({ fic_mis_date, limit_per_rule }) =>
      runDataQualitySourceRules({ fic_mis_date, limit_per_rule }),
  })

  const { data: availableDatesRaw = [], isLoading: datesLoading } = useQuery({
    queryKey: ['dq-source-dates', { limit: 500 }],
    queryFn: () => getDataQualitySourceDates({ limit: 500 }),
    retry: false
  })

  const availableDates = useMemo(() => {
    const list = Array.isArray(availableDatesRaw) ? availableDatesRaw : []
    return list
      .map((s) => {
        const d = new Date(s)
        return Number.isNaN(d.getTime()) ? null : d
      })
      .filter(Boolean)
  }, [availableDatesRaw])

  const availableDateSet = useMemo(() => {
    const set = new Set()
    availableDates.forEach((d) => {
      const y = d.getFullYear()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      const dd = String(d.getDate()).padStart(2, '0')
      set.add(`${y}-${m}-${dd}`)
    })
    return set
  }, [availableDates])

  useEffect(() => {
    if (!availableDates.length) return
    // If current selection isn't in DB, default to most recent available date.
    const fmt = (dt) => {
      const y = dt.getFullYear()
      const m = String(dt.getMonth() + 1).padStart(2, '0')
      const dd = String(dt.getDate()).padStart(2, '0')
      return `${y}-${m}-${dd}`
    }
    if (!sourceRulesDate || !availableDateSet.has(fmt(sourceRulesDate))) {
      setSourceRulesDate(availableDates[0])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableDatesRaw])

  const sourceIssues = Array.isArray(sourceRulesMutation.data) ? sourceRulesMutation.data : []

  const issuesSummary = useMemo(() => {
    const byRule = {}
    sourceIssues.forEach((i) => {
      const k = `${i.rule_id || ''} ${i.rule_name || ''}`.trim()
      byRule[k] = (byRule[k] || 0) + 1
    })
    return Object.entries(byRule).sort((a, b) => b[1] - a[1]).slice(0, 8)
  }, [sourceIssues])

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

  const toYmd = (dt) => {
    const y = dt.getFullYear()
    const m = String(dt.getMonth() + 1).padStart(2, '0')
    const d = String(dt.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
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
          {/* Source-table rule checks */}
          <div className="data-quality-table-card">
            <div className="card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <h2 style={{ margin: 0 }}>Source Table Rule Checks</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <DatePicker
                  selected={sourceRulesDate}
                  onChange={(d) => setSourceRulesDate(d)}
                  dateFormat="yyyy-MM-dd"
                  placeholderText={datesLoading ? 'Loading dates...' : 'Select FIC MIS Date'}
                  customInput={<DateInputWithIcon />}
                  popperClassName="ecl-datepicker-popper"
                  includeDates={availableDates.length ? availableDates : undefined}
                />
                <button
                  type="button"
                  className="btn-checklist data-quality-apply-btn"
                  onClick={() => {
                    if (!sourceRulesDate) return
                    const ymd = toYmd(sourceRulesDate)
                    if (availableDateSet.size > 0 && !availableDateSet.has(ymd)) return
                    sourceRulesMutation.mutate({ fic_mis_date: ymd, limit_per_rule: 200 })
                  }}
                  disabled={!sourceRulesDate || sourceRulesMutation.isLoading || (availableDateSet.size > 0 && !availableDateSet.has(toYmd(sourceRulesDate)))}
                  title={!sourceRulesDate ? 'Select a date first' : 'Run checks'}
                >
                  <Play size={16} />
                  {sourceRulesMutation.isLoading ? 'Running...' : 'Run checks'}
                </button>
              </div>
            </div>

            {sourceRulesMutation.isError && (
              <div className="ecl-movement-results-error" style={{ marginTop: '10px' }}>
                Failed to run source rules: {sourceRulesMutation.error?.message || 'Unknown error'}
              </div>
            )}

            {sourceRulesMutation.isSuccess && (
              <div style={{ padding: '10px 14px', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                Found <strong>{sourceIssues.length}</strong> issue(s).
                {issuesSummary.length > 0 && (
                  <span>
                    {' '}Top rules: {issuesSummary.map(([k, v]) => `${k} (${v})`).join(', ')}.
                  </span>
                )}
              </div>
            )}

            <div className="table-wrap dq-no-xscroll">
              <table className="ecl-table dq-issues-table">
                <thead>
                  <tr>
                    <th>Table</th>
                    <th>Rule</th>
                    <th style={{ textAlign: 'center' }}>Severity</th>
                    <th>Account</th>
                    <th>Message</th>
                    <th style={{ textAlign: 'center' }}>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {sourceIssues.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: '12px' }}>
                        {sourceRulesMutation.isIdle
                          ? 'Select a date and click "Run checks" to evaluate the source-table rules.'
                          : 'No issues found (or no matching staging tables for that date).'}
                      </td>
                    </tr>
                  ) : (
                    sourceIssues.slice(0, 1000).flatMap((row, idx) => {
                      const key = `${row.table_name}-${row.rule_id}-${idx}`
                      const isOpen = expandedIssueKey === key
                      return [
                        (
                          <tr key={key}>
                            <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{row.table_name}</td>
                            <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                              {row.rule_id} {row.rule_name}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <span className={getSeverityClass(row.severity)}>{row.severity}</span>
                            </td>
                            <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{row.account_number || '-'}</td>
                            <td className="dq-wrap" style={{ color: 'var(--text-secondary)' }}>{row.message}</td>
                            <td style={{ textAlign: 'center' }}>
                              <button
                                type="button"
                                className="dq-details-btn"
                                onClick={() => setExpandedIssueKey((prev) => (prev === key ? null : key))}
                              >
                                {isOpen ? 'Hide' : 'View'}
                              </button>
                            </td>
                          </tr>
                        ),
                        isOpen ? (
                          <tr key={`${key}-details`} className="dq-details-row">
                            <td colSpan={6} style={{ padding: '10px 12px' }}>
                              <div className="dq-details-grid">
                                <div><strong>D_START_DATE:</strong> {row.d_start_date || '-'}</div>
                                <div><strong>D_LAST_PAYMENT_DATE:</strong> {row.d_last_payment_date || '-'}</div>
                                <div><strong>FIC_MIS_DATE:</strong> {row.fic_mis_date || '-'}</div>
                                <div><strong>D_NEXT_PAYMENT_DATE:</strong> {row.d_next_payment_date || '-'}</div>
                                <div><strong>D_MATURITY_DATE:</strong> {row.d_maturity_date || '-'}</div>
                                <div><strong>N_CURR_PAYMENT_RECD:</strong> {row.n_curr_payment_recd ?? '-'}</div>
                                <div><strong>N_EOP_BAL:</strong> {row.n_eop_bal ?? '-'}</div>
                                <div><strong>V_REPAYMENT_TYPE:</strong> {row.v_repayment_type || '-'}</div>
                                <div><strong>N_INTEREST_FREQ:</strong> {row.n_interest_freq ?? '-'}</div>
                                <div><strong>V_INTEREST_FREQ_UNIT:</strong> {row.v_interest_freq_unit || '-'}</div>
                              </div>
                            </td>
                          </tr>
                        ) : null
                      ].filter(Boolean)
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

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

