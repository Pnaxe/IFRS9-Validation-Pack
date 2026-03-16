import { useEffect, useMemo, useState, forwardRef } from 'react'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { Calendar, Play } from 'lucide-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { getDataQualitySourceDates, getDataQualitySourceRulesReport } from '../api/api'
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

DateInputWithIcon.displayName = 'DateInputWithIcon'

export default function DataQuality() {
  const [selectedDate, setSelectedDate] = useState(null)
  const [expandedIssueKey, setExpandedIssueKey] = useState(null)

  const { data: availableDatesRaw = [], isLoading: datesLoading, isError: datesError, error: datesErr } = useQuery({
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
    setSelectedDate((prev) => prev || availableDates[0])
  }, [availableDates])

  const toYmd = (dt) => {
    const y = dt.getFullYear()
    const m = String(dt.getMonth() + 1).padStart(2, '0')
    const d = String(dt.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }

  const sourceRulesMutation = useMutation({
    mutationFn: ({ fic_mis_date, limit_per_rule }) =>
      getDataQualitySourceRulesReport({ fic_mis_date, limit_per_rule, top_n: 20 })
  })

  const report = sourceRulesMutation.data && typeof sourceRulesMutation.data === 'object'
    ? sourceRulesMutation.data
    : null
  const sourceIssues = Array.isArray(report?.issues) ? report.issues : []

  const issuesSummary = useMemo(() => {
    const byRule = {}
    sourceIssues.forEach((i) => {
      const k = `${i.rule_id || ''} ${i.rule_name || ''}`.trim()
      byRule[k] = (byRule[k] || 0) + 1
    })
    return Object.entries(byRule).sort((a, b) => b[1] - a[1]).slice(0, 6)
  }, [sourceIssues])

  const getSeverityClass = (severity) => {
    if (severity === 'Critical') return 'data-quality-badge data-quality-badge-critical'
    if (severity === 'High') return 'data-quality-badge data-quality-badge-high'
    return 'data-quality-badge data-quality-badge-medium'
  }

  const canRun = Boolean(
    selectedDate &&
    (availableDateSet.size === 0 || availableDateSet.has(toYmd(selectedDate)))
  )
  return (
    <div className="data-quality-page reports-container">
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">Data Quality</h2>
          <p className="report-subtitle">
            Select data, run the source checks, and review the issues returned.
          </p>
        </div>
      </div>

      <div className="filters-container dq-top-controls" style={{ flexShrink: 0 }}>
        <div className="report-filters">
          <div className="report-filters-left dq-top-controls-inner">
            <div className="filter-group dq-top-picker">
              <label className="filter-label" style={{ marginRight: '8px' }}>
                FIC MIS Date:
              </label>
              <DatePicker
                selected={selectedDate}
                onChange={(d) => setSelectedDate(d)}
                dateFormat="yyyy-MM-dd"
                placeholderText={datesLoading ? 'Loading dates...' : 'Select a date'}
                customInput={<DateInputWithIcon />}
                popperClassName="ecl-datepicker-popper"
                includeDates={availableDates.length ? availableDates : undefined}
              />
            </div>

            <button
              type="button"
              className={`dq-top-run-button ${sourceRulesMutation.isLoading ? 'is-loading' : ''}`}
              disabled={!canRun || sourceRulesMutation.isLoading}
              onClick={() => {
                if (!selectedDate) return
                const ymd = toYmd(selectedDate)
                if (availableDateSet.size > 0 && !availableDateSet.has(ymd)) return
                setExpandedIssueKey(null)
                sourceRulesMutation.mutate({ fic_mis_date: ymd, limit_per_rule: 200 })
              }}
            >
              {sourceRulesMutation.isLoading ? (
                <>
                  <span className="dq-spinner dq-spinner-small" aria-hidden />
                  <span>Running checks...</span>
                </>
              ) : (
                <>
                  <Play size={16} />
                  <span>Run Check</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {datesError && (
        <div className="dq-inline-state dq-inline-error" style={{ padding: '0 20px 16px' }}>
          Failed to load available dates: {datesErr?.message || 'Unknown error'}
        </div>
      )}

      {!datesLoading && availableDatesRaw.length === 0 && !datesError && (
        <div className="dq-inline-state" style={{ padding: '0 20px 16px' }}>
          No staging dates found in the source tables.
        </div>
      )}

      {sourceRulesMutation.isError && (
        <div className="data-quality-table-card">
          <div className="card-header">
            <h2>Run Error</h2>
          </div>
          <div className="dq-results-empty">
            Failed to run checks: {sourceRulesMutation.error?.message || 'Unknown error'}
          </div>
        </div>
      )}

      {sourceRulesMutation.isSuccess && (
        <div className="data-quality-table-card">
          <div className="card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <h2 style={{ margin: 0 }}>Issues Returned</h2>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
              Found <strong>{sourceIssues.length}</strong> issue(s)
              {issuesSummary.length > 0 ? `. Top rules: ${issuesSummary.map(([k, v]) => `${k} (${v})`).join(', ')}.` : '.'}
            </div>
          </div>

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
                    <td colSpan={6} className="dq-results-empty">
                      No issues found for the selected date.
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
      )}
    </div>
  )
}
