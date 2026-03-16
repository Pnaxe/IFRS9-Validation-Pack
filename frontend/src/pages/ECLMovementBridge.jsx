import { useState, useMemo, forwardRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { format, subMonths } from 'date-fns'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { Eye, Calendar, Play, Trash2 } from 'lucide-react'
import { getValidationRuns, getDataFiles, deleteValidationRun } from '../api/api'
import './DataManagement.css'
import './ECLMovementBridge.css'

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

export default function ECLMovementBridge() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [dateFrom, setDateFrom] = useState(null)
  const [dateTo, setDateTo] = useState(null)
  const [statusFilter, setStatusFilter] = useState('')
  const [dataSourceFileId, setDataSourceFileId] = useState('')
  const [currentPeriodDate, setCurrentPeriodDate] = useState(new Date())
  const [priorPeriodDate, setPriorPeriodDate] = useState(initialPriorDate)
  const [currentRunKey, setCurrentRunKey] = useState(1)
  const [priorRunKey, setPriorRunKey] = useState(1)
  const [currentPage, setCurrentPage] = useState(1)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [runToDelete, setRunToDelete] = useState(null)
  const [toast, setToast] = useState({ message: null, type: 'success', visible: false })
  const limit = 25

  const showToast = (message, type = 'success', duration = 3000) => {
    setToast({ message, type, visible: true })
    if (duration > 0) {
      setTimeout(() => {
        setToast((prev) => ({ ...prev, visible: false }))
        setTimeout(() => {
          setToast({ message: null, type: 'success', visible: false })
        }, 300)
      }, duration)
    }
  }

  const deleteMutation = useMutation({
    mutationFn: (runId) => deleteValidationRun(runId),
    onSuccess: () => {
      queryClient.invalidateQueries(['validation-runs-ecl'])
      setShowDeleteModal(false)
      setRunToDelete(null)
      showToast('Run deleted successfully!', 'success')
    },
    onError: (err) => {
      showToast(`Delete failed: ${err.message}`, 'error')
    }
  })

  const { data: eclDataFiles = [] } = useQuery({
    queryKey: ['data-files-ecl', 'ecl_data'],
    queryFn: () => getDataFiles({ file_type: 'ecl_data', limit: 100 }),
    retry: false
  })

  const { data: runs = [], isLoading, isError, error } = useQuery({
    queryKey: ['validation-runs-ecl', { limit: 500 }],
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

  const handleStatusFilterChange = (e) => {
    setStatusFilter(e.target.value)
    setCurrentPage(1)
  }

  const handleRun = () => {
    const q = new URLSearchParams({
      current_period_date: format(currentPeriodDate, 'yyyy-MM-dd'),
      prior_period_date: format(priorPeriodDate, 'yyyy-MM-dd'),
      current_run_key: String(currentRunKey || 1),
      prior_run_key: String(priorRunKey || 1)
    })
    if (dataSourceFileId) q.set('file_id', dataSourceFileId)
    navigate(`/ecl-movement/results?${q.toString()}`)
  }

  const handleDeleteClick = (run) => {
    setRunToDelete(run)
    setShowDeleteModal(true)
  }

  const handleConfirmDelete = () => {
    if (!runToDelete) return
    deleteMutation.mutate(runToDelete.run_id)
  }

  const handleViewResults = (run) => {
    const runDate = typeof run.run_date === 'string' ? run.run_date : format(new Date(run.run_date), 'yyyy-MM-dd')
    const priorDate = format(subMonths(new Date(runDate), 1), 'yyyy-MM-dd')
    const q = new URLSearchParams({
      current_period_date: runDate,
      prior_period_date: priorDate,
      current_run_key: String(run.run_key ?? 1),
      prior_run_key: String(run.run_key ?? 1)
    })
    navigate(`/ecl-movement/results?${q.toString()}`)
  }

  const getStatusBadgeClass = (status) => {
    const s = (status || '').toLowerCase()
    if (s === 'pass') return 'status-badge-success'
    if (s === 'fail') return 'status-badge-error'
    return 'status-badge-neutral'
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

  const getToastBackgroundColor = (type) => {
    switch (type) {
      case 'success':
        return '#10b981'
      case 'error':
        return '#ef4444'
      default:
        return '#10b981'
    }
  }

  const getToastIcon = (type) => {
    const iconProps = { width: 20, height: 20 }
    if (type === 'success') {
      return (
        <svg {...iconProps} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      )
    }
    if (type === 'error') {
      return (
        <svg {...iconProps} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      )
    }
    return null
  }

  return (
    <div
      className="reports-container"
      style={{
        minHeight: '100%',
        overflow: 'auto',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative'
      }}
    >
      {/* Toast */}
      {toast.visible && toast.message && (
        <div className="success-toast">
          <div
            className="success-toast-content"
            style={{ background: getToastBackgroundColor(toast.type) }}
          >
            {getToastIcon(toast.type)}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Header Section */}
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">ECL Movement Bridge</h2>
          <p className="report-subtitle">
            Run history and ECL movement for auditors and EXCO. View results for each validation run.
          </p>
        </div>
        <div
          className="report-header-right ecl-movement-run-controls"
          style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}
        >
          {/* Data Source */}
          <div className="filter-group">
            <label className="filter-label" style={{ marginRight: '8px' }}>
              Data Source:
            </label>
            <select
              value={dataSourceFileId}
              onChange={(e) => setDataSourceFileId(e.target.value)}
              className="filter-input"
              style={{ minWidth: '160px', width: '160px' }}
            >
              <option value="">Use default / no file</option>
              {eclDataFiles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.filename}
                </option>
              ))}
            </select>
          </div>

          {/* Current FIC MIS Date */}
          <div className="filter-group">
            <label className="filter-label" style={{ marginRight: '8px' }}>
              Current FIC MIS Date:
            </label>
            <DatePicker
              selected={currentPeriodDate}
              onChange={(d) => setCurrentPeriodDate(d)}
              dateFormat="yyyy-MM-dd"
              customInput={<DateInputWithIcon />}
              popperClassName="ecl-datepicker-popper"
              style={{ minWidth: '140px', width: '140px' }}
            />
          </div>

          {/* Prior FIC MIS Date */}
          <div className="filter-group">
            <label className="filter-label" style={{ marginRight: '8px' }}>
              Prior FIC MIS Date:
            </label>
            <DatePicker
              selected={priorPeriodDate}
              onChange={(d) => setPriorPeriodDate(d)}
              dateFormat="yyyy-MM-dd"
              customInput={<DateInputWithIcon />}
              popperClassName="ecl-datepicker-popper"
              style={{ minWidth: '140px', width: '140px' }}
            />
          </div>

          {/* Current Run Key */}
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

          {/* Prior Run Key */}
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
            onClick={handleRun}
            className="btn-checklist ecl-movement-run-btn"
          >
            <Play size={16} />
            Execute
          </button>
        </div>
      </div>

      {/* Filters Container */}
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

        {/* Error Display */}
        {isError && (
          <div className="error-display">
            {error?.message || 'Failed to load run history.'}
          </div>
        )}
      </div>

      {/* Table Container */}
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
            <div className="loading-spinner" />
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
              {pageRuns.map((run, idx) => (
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
                    <div
                      style={{
                        display: 'flex',
                        gap: '12px',
                        alignItems: 'center'
                      }}
                    >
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
                        title="View results"
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClick(run)}
                        style={{
                          color: '#dc2626',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 0
                        }}
                        title="Delete run"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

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

      {/* Delete Confirmation Modal */}
      {showDeleteModal && runToDelete && (
        <div
          className="modal-overlay"
          onClick={() => setShowDeleteModal(false)}
        >
          <div
            className="modal-dialog"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '500px' }}
          >
            <div className="modal-header">
              <h3 className="modal-title">Confirm Delete</h3>
              <button
                className="modal-close-btn"
                onClick={() => setShowDeleteModal(false)}
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <div className="modal-body">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  marginBottom: '16px'
                }}
              >
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '50%',
                    background: '#fee2e2',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <Trash2 size={24} color="#ef4444" />
                </div>
                <div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      marginBottom: '4px'
                    }}
                  >
                    Are you sure you want to delete this run?
                  </p>
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.75rem',
                      color: 'var(--text-secondary)'
                    }}
                  >
                    Run ID {runToDelete.run_id} ({formatRunDate(runToDelete.run_date)}) – This action cannot be undone.
                  </p>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="modal-btn modal-btn-cancel"
                onClick={() => setShowDeleteModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="modal-btn modal-btn-delete"
                onClick={handleConfirmDelete}
                disabled={deleteMutation.isLoading}
              >
                {deleteMutation.isLoading ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pagination Footer */}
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
