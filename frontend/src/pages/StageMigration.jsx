import { useState, useMemo, forwardRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, subMonths } from 'date-fns'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { Calendar, Play, Eye } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { getValidationRuns } from '../api/api'
import './DataManagement.css'
import './ECLMovementBridge.css'
import './StageMigration.css'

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

const initialPriorDate = new Date()
initialPriorDate.setMonth(initialPriorDate.getMonth() - 1)

export default function StageMigration() {
  const navigate = useNavigate()
  const [currentDate, setCurrentDate] = useState(new Date())
  const [priorDate, setPriorDate] = useState(initialPriorDate)
  const [currentRunKey, setCurrentRunKey] = useState(1)
  const [priorRunKey, setPriorRunKey] = useState(1)
  const [dateFrom, setDateFrom] = useState(null)
  const [dateTo, setDateTo] = useState(null)
  const [statusFilter, setStatusFilter] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const limit = 25

  const { data: runs = [], isLoading, isError, error } = useQuery({
    queryKey: ['validation-runs-stage-migration', { limit: 500 }],
    queryFn: () => getValidationRuns({ limit: 500 }),
    retry: false
  })

  const filteredRuns = useMemo(() => {
    let list = runs
    if (dateFrom) {
      const from = dateFrom instanceof Date ? dateFrom : new Date(dateFrom)
      list = list.filter((r) => {
        const rd = typeof r.run_date === 'string' ? new Date(r.run_date) : r.run_date
        return rd >= from
      })
    }
    if (dateTo) {
      const to = dateTo instanceof Date ? dateTo : new Date(dateTo)
      list = list.filter((r) => {
        const rd = typeof r.run_date === 'string' ? new Date(r.run_date) : r.run_date
        return rd <= to
      })
    }
    if (statusFilter) {
      list = list.filter(
        (r) => (r.validation_status || '').toLowerCase() === statusFilter.toLowerCase()
      )
    }
    return list
  }, [runs, dateFrom, dateTo, statusFilter])

  const totalRuns = filteredRuns.length
  const totalPages = Math.max(1, Math.ceil(totalRuns / limit))
  const currentPageSafe = Math.min(currentPage, totalPages)
  const startIndex = (currentPageSafe - 1) * limit
  const endIndex = startIndex + limit
  const pageRuns = filteredRuns.slice(startIndex, endIndex)
  const displayStart = totalRuns === 0 ? 0 : startIndex + 1
  const displayEnd = Math.min(endIndex, totalRuns)

  const handleViewResults = (run) => {
    const runDate =
      typeof run.run_date === 'string'
        ? run.run_date
        : format(new Date(run.run_date), 'yyyy-MM-dd')
    const prior = format(subMonths(new Date(runDate), 1), 'yyyy-MM-dd')
    const q = new URLSearchParams({
      current_period_date: runDate,
      prior_period_date: prior,
      current_run_key: String(run.run_key ?? 1),
      prior_run_key: String(run.run_key ?? 1)
    })
    navigate(`/stage-migration/results?${q.toString()}`)
  }

  const handleExecute = () => {
    const q = new URLSearchParams({
      current_period_date: format(currentDate, 'yyyy-MM-dd'),
      prior_period_date: format(priorDate, 'yyyy-MM-dd'),
      current_run_key: String(currentRunKey),
      prior_run_key: String(priorRunKey)
    })
    navigate(`/stage-migration/results?${q.toString()}`)
  }

  const handleStatusFilterChange = (e) => {
    setStatusFilter(e.target.value)
    setCurrentPage(1)
  }

  const formatRunDate = (d) => {
    if (!d) return '-'
    const dt = typeof d === 'string' ? new Date(d) : d
    return format(dt, 'yyyy-MM-dd')
  }

  const formatCreatedDate = (d) => {
    if (!d) return '-'
    const dt = typeof d === 'string' ? new Date(d) : d
    return format(dt, 'yyyy-MM-dd HH:mm')
  }

  const getStatusBadgeClass = (status) => {
    const s = (status || '').toLowerCase()
    if (s === 'pass') return 'status-badge-success'
    if (s === 'fail') return 'status-badge-error'
    return 'status-badge-neutral'
  }

  return (
    <div
      className="stage-migration-page reports-container"
      style={{
        height: '100%',
        maxHeight: '100%',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative'
      }}
    >
      {/* Header – pixel-perfect to ECL Movement Bridge */}
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">Stage Migration Analysis</h2>
          <p className="report-subtitle">
            Stage migration summary, movement by portfolio, and red flag exceptions for the selected period.
          </p>
        </div>
        <div
          className="report-header-right stage-migration-run-controls"
          style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}
        >
          <div className="filter-group">
            <label className="filter-label" style={{ marginRight: '8px' }}>
              Current Period:
            </label>
            <DatePicker
              selected={currentDate}
              onChange={(date) => setCurrentDate(date)}
              dateFormat="yyyy-MM-dd"
              customInput={<DateInputWithIcon />}
              popperClassName="ecl-datepicker-popper"
              style={{ minWidth: '140px', width: '140px' }}
            />
          </div>
          <div className="filter-group">
            <label className="filter-label" style={{ marginRight: '8px' }}>
              Prior Period:
            </label>
            <DatePicker
              selected={priorDate}
              onChange={(date) => setPriorDate(date)}
              dateFormat="yyyy-MM-dd"
              customInput={<DateInputWithIcon />}
              popperClassName="ecl-datepicker-popper"
              style={{ minWidth: '140px', width: '140px' }}
            />
          </div>
          <div className="filter-group">
            <label className="filter-label" style={{ marginRight: '8px' }}>
              Current Run Key:
            </label>
            <input
              type="number"
              min={1}
              value={currentRunKey}
              onChange={(e) => setCurrentRunKey(parseInt(e.target.value, 10) || 1)}
              className="filter-input"
              style={{ minWidth: '80px', width: '80px' }}
            />
          </div>
          <div className="filter-group">
            <label className="filter-label" style={{ marginRight: '8px' }}>
              Prior Run Key:
            </label>
            <input
              type="number"
              min={1}
              value={priorRunKey}
              onChange={(e) => setPriorRunKey(parseInt(e.target.value, 10) || 1)}
              className="filter-input"
              style={{ minWidth: '80px', width: '80px' }}
            />
          </div>
          <button
            type="button"
            onClick={handleExecute}
            className="btn-checklist stage-migration-execute-btn"
          >
            <Play size={16} />
            Execute
          </button>
        </div>
      </div>

      {/* Filters Container – match ECL Movement Bridge */}
      <div className="filters-container" style={{ flexShrink: 0 }}>
        <div className="report-filters">
          <div className="report-filters-left">
            {/* Run Date From */}
            <div className="filter-group">
              <label className="filter-label" style={{ marginRight: '8px' }}>
                Run Date From:
              </label>
              <DatePicker
                selected={dateFrom}
                onChange={(d) => {
                  setDateFrom(d)
                  setCurrentPage(1)
                }}
                dateFormat="yyyy-MM-dd"
                placeholderText="All"
                isClearable
                customInput={<DateInputWithIcon />}
                popperClassName="ecl-datepicker-popper"
                style={{ minWidth: '140px', width: '140px' }}
              />
            </div>

            {/* Run Date To */}
            <div className="filter-group">
              <label className="filter-label" style={{ marginRight: '8px' }}>
                Run Date To:
              </label>
              <DatePicker
                selected={dateTo}
                onChange={(d) => {
                  setDateTo(d)
                  setCurrentPage(1)
                }}
                dateFormat="yyyy-MM-dd"
                placeholderText="All"
                isClearable
                customInput={<DateInputWithIcon />}
                popperClassName="ecl-datepicker-popper"
                style={{ minWidth: '140px', width: '140px' }}
              />
            </div>

            {/* Status Filter */}
            <div className="filter-group">
              <label className="filter-label" style={{ marginRight: '8px' }}>
                Status:
              </label>
              <select
                value={statusFilter}
                onChange={handleStatusFilterChange}
                className="filter-input"
                style={{ minWidth: '140px', width: '140px' }}
              >
                <option value="">All Statuses</option>
                <option value="Pass">Pass</option>
                <option value="Warning">Warning</option>
                <option value="Fail">Fail</option>
              </select>
              {statusFilter && (
                <button
                  type="button"
                  onClick={() => setStatusFilter('')}
                  style={{
                    marginLeft: '8px',
                    padding: '6px 10px',
                    background: 'transparent',
                    border: '1px solid var(--border-color)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.7rem',
                    color: 'var(--text-secondary)'
                  }}
                  title="Clear status filter"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Run history table – list of reports, with pagination */}
      <div
        className="report-content-container ecl-table-container"
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          overflow: 'auto',
          minHeight: 0,
          padding: 0,
          height: '100%'
        }}
      >
        {isLoading && runs.length === 0 ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '200px',
              gap: '16px'
            }}
          >
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
              Loading run history...
            </p>
          </div>
        ) : (
          <table className="ecl-table" style={{ fontSize: '0.75rem', width: '100%' }}>
            <thead
              style={{
                position: 'sticky',
                top: 0,
                zIndex: 10,
                background: 'var(--sidebar-bg)'
              }}
            >
              <tr>
                <th style={{ padding: '6px 10px' }}>RUN ID</th>
                <th style={{ padding: '6px 10px' }}>RUN DATE</th>
                <th style={{ padding: '6px 10px' }}>FIC MIS DATE</th>
                <th style={{ padding: '6px 10px', textAlign: 'right' }}>RUN KEY</th>
                <th style={{ padding: '6px 10px' }}>STATUS</th>
                <th style={{ padding: '6px 10px', textAlign: 'right' }}>EXCEPTIONS</th>
                <th style={{ padding: '6px 10px' }}>CREATED BY</th>
                <th style={{ padding: '6px 10px' }}>CREATED DATE</th>
                <th style={{ padding: '6px 10px' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {isError ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '16px', color: '#dc2626' }}>
                    {error?.message || 'Failed to load run history.'}
                  </td>
                </tr>
              ) : totalRuns === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '16px' }}>
                    No validation runs found.
                  </td>
                </tr>
              ) : (
                pageRuns.map((run, idx) => (
                  <tr
                    key={run.run_id}
                    style={{
                      height: '32px',
                      backgroundColor:
                        (startIndex + idx) % 2 === 0 ? '#fafafa' : '#f3f4f6'
                    }}
                  >
                    <td style={{ padding: '4px 10px' }}>{run.run_id}</td>
                    <td style={{ padding: '4px 10px' }}>{formatRunDate(run.run_date)}</td>
                    <td style={{ padding: '4px 10px' }}>{formatRunDate(run.fic_mis_date)}</td>
                    <td style={{ padding: '4px 10px', textAlign: 'right' }}>{run.run_key ?? '-'}</td>
                    <td style={{ padding: '4px 10px' }}>
                      <span className={`status-badge ${getStatusBadgeClass(run.validation_status)}`}>
                        {run.validation_status || '-'}
                      </span>
                    </td>
                    <td style={{ padding: '4px 10px', textAlign: 'right' }}>
                      {run.total_exceptions != null ? run.total_exceptions : '-'}
                    </td>
                    <td style={{ padding: '4px 10px', color: 'var(--text-secondary)' }}>
                      {run.created_by || '-'}
                    </td>
                    <td style={{ padding: '4px 10px', color: 'var(--text-secondary)', fontSize: '0.7rem' }}>
                      {formatCreatedDate(run.created_date)}
                    </td>
                    <td style={{ padding: '4px 10px' }}>
                      <button
                        type="button"
                        onClick={() => handleViewResults(run)}
                        style={{
                          color: '#2563eb',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 0
                        }}
                        title="View stage migration report"
                      >
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}

              {/* Empty placeholder rows to always show 25 rows */}
              {Array.from({
                length: Math.max(0, limit - pageRuns.length)
              }).map((_, index) => (
                <tr
                  key={`empty-${index}`}
                  style={{
                    height: '32px',
                    backgroundColor:
                      (pageRuns.length + index) % 2 === 0 ? '#fafafa' : '#f3f4f6'
                  }}
                >
                  <td style={{ padding: '4px 10px' }}>&nbsp;</td>
                  <td style={{ padding: '4px 10px' }}>&nbsp;</td>
                  <td style={{ padding: '4px 10px' }}>&nbsp;</td>
                  <td style={{ padding: '4px 10px' }}>&nbsp;</td>
                  <td style={{ padding: '4px 10px' }}>&nbsp;</td>
                  <td style={{ padding: '4px 10px' }}>&nbsp;</td>
                  <td style={{ padding: '4px 10px' }}>&nbsp;</td>
                  <td style={{ padding: '4px 10px' }}>&nbsp;</td>
                  <td style={{ padding: '4px 10px' }}>&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Footer – match ECL Movement Bridge */}
      <div className="ecl-table-footer" style={{ flexShrink: 0 }}>
        <div className="table-footer-left">
          Showing {displayStart} to {displayEnd} of {totalRuns || 0} results.
        </div>
        <div className="table-footer-right">
          {totalPages > 1 && (
            <div className="pagination-controls">
              <button
                type="button"
                className="pagination-btn"
                onClick={() =>
                  setCurrentPage((prev) => Math.max(1, prev - 1))
                }
                disabled={currentPageSafe === 1}
              >
                Previous
              </button>
              <span
                className="pagination-info"
                style={{ fontSize: '0.7rem' }}
              >
                Page {currentPageSafe} of {totalPages}
              </span>
              <button
                type="button"
                className="pagination-btn"
                onClick={() =>
                  setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                }
                disabled={currentPageSafe === totalPages}
              >
                Next
              </button>
            </div>
          )}
          {totalPages <= 1 && (
            <div
              style={{
                fontSize: '0.7rem',
                color: 'var(--text-secondary)'
              }}
            >
              All data displayed
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
