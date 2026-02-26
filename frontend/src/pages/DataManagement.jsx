import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Upload,
  File,
  CheckCircle,
  XCircle,
  Eye,
  Trash2,
  Loader2,
  Info
} from 'lucide-react'
import {
  getDataFiles,
  deleteDataFile,
  processDataFile
} from '../api/api'
import './DataManagement.css'

export default function DataManagement() {
  const queryClient = useQueryClient()

  // Data and API state
  const {
    data: dataFiles = [],
    isLoading: filesLoading,
    isError,
    error
  } = useQuery({
    queryKey: ['data-files'],
    queryFn: async () => {
      try {
        return await getDataFiles()
      } catch (err) {
        if (err.response?.status === 404) {
          return []
        }
        throw err
      }
    },
    retry: false
  })

  const deleteMutation = useMutation({
    mutationFn: (fileId) => deleteDataFile(fileId),
    onSuccess: () => {
      queryClient.invalidateQueries(['data-files'])
      setShowDeleteModal(false)
      setFileToDelete(null)
      showToast('File deleted successfully!', 'success')
    },
    onError: (err) => {
      showToast(`Delete failed: ${err.message}`, 'error')
    }
  })

  const processMutation = useMutation({
    mutationFn: (fileId) => processDataFile(fileId),
    onSuccess: () => {
      queryClient.invalidateQueries(['data-files'])
      showToast('File processing started!', 'success')
    },
    onError: (err) => {
      showToast(`Processing failed: ${err.message}`, 'error')
    }
  })

  // Filters & search
  const [searchTerm, setSearchTerm] = useState('')
  const [activeSearchTerm, setActiveSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const limit = 25

  // Modal & selection state
  const [showViewModal, setShowViewModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [fileToDelete, setFileToDelete] = useState(null)

  // Toast state
  const [toast, setToast] = useState({ message: null, type: 'success', visible: false })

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

  // Derived data
  const filteredFiles = useMemo(() => {
    let files = Array.isArray(dataFiles) ? dataFiles : []

    if (activeSearchTerm) {
      const term = activeSearchTerm.toLowerCase()
      files = files.filter((f) =>
        (f.filename || '').toLowerCase().includes(term)
      )
    }

    if (typeFilter) {
      files = files.filter((f) => f.file_type === typeFilter)
    }

    if (statusFilter) {
      files = files.filter((f) => (f.status || '').toLowerCase() === statusFilter.toLowerCase())
    }

    return files
  }, [dataFiles, activeSearchTerm, typeFilter, statusFilter])

  const totalFiles = filteredFiles.length
  const totalPages = Math.max(1, Math.ceil(totalFiles / limit))
  const currentPageSafe = Math.min(currentPage, totalPages)
  const startIndex = (currentPageSafe - 1) * limit
  const endIndex = startIndex + limit
  const pageFiles = filteredFiles.slice(startIndex, endIndex)
  const displayStart = totalFiles === 0 ? 0 : startIndex + 1
  const displayEnd = Math.min(endIndex, totalFiles)

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    setActiveSearchTerm(searchTerm.trim())
    setCurrentPage(1)
  }

  const clearSearch = () => {
    setSearchTerm('')
    setActiveSearchTerm('')
    setCurrentPage(1)
  }

  const handleTypeFilterChange = (e) => {
    setTypeFilter(e.target.value)
    setCurrentPage(1)
  }

  const handleStatusFilterChange = (e) => {
    setStatusFilter(e.target.value)
    setCurrentPage(1)
  }

  // Upload handlers (Add File modal)
  const handleViewRecord = (file) => {
    setSelectedRecord(file)
    setShowViewModal(true)
  }

  const handleDeleteClick = (file) => {
    setFileToDelete(file)
    setShowDeleteModal(true)
  }

  const handleConfirmDelete = () => {
    if (!fileToDelete) return
    deleteMutation.mutate(fileToDelete.id)
  }

  const handleProcess = (file) => {
    if (!file) return
    processMutation.mutate(file.id)
  }

  const getFileTypeLabel = (type) => {
    const types = {
      ecl_data: 'ECL Data',
      stage_migration: 'Stage Migration',
      data_quality: 'Data Quality',
      parameters: 'Parameters',
      portfolio: 'Portfolio',
      gl_data: 'GL Data',
      overlay: 'Overlay',
      outcome_events: 'Outcome Events'
    }
    return types[type] || type
  }

  const formatSize = (bytes) => {
    if (!bytes && bytes !== 0) return '-'
    const mb = bytes / 1024 / 1024
    return `${mb.toFixed(2)} MB`
  }

  const formatDateTime = (value) => {
    if (!value) return '-'
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return String(value)
    return d.toLocaleString()
  }

  const getToastBackgroundColor = (type) => {
    switch (type) {
      case 'success':
        return '#10b981'
      case 'error':
        return '#ef4444'
      case 'info':
        return '#2563eb'
      case 'warning':
        return '#f59e0b'
      default:
        return '#10b981'
    }
  }

  const getToastIcon = (type) => {
    const iconProps = {
      width: 20,
      height: 20
    }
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
        height: '100%',
        maxHeight: '100%',
        overflow: 'hidden',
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
          <h2 className="report-title">Data Management</h2>
          <p className="report-subtitle">
            Manage uploaded IFRS 9 data files and monitor their processing status.
          </p>
        </div>
        <div
          className="report-header-right"
          style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
        >
          <Link to="/data-management/upload" className="btn-checklist">
            <Upload />
            Upload Data
          </Link>
        </div>
      </div>

      {/* Filters Container */}
      <div className="filters-container" style={{ flexShrink: 0 }}>
        {/* Filters Section */}
        <div className="report-filters">
          <div className="report-filters-left">
            {/* Search */}
            <form onSubmit={handleSearchSubmit} className="filter-group">
              <div
                className="search-input-wrapper"
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by file name..."
                  className="filter-input search-input"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    style={{
                      position: 'absolute',
                      right: '8px',
                      padding: '4px 6px',
                      background: 'transparent',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontSize: '1rem',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '20px',
                      height: '20px'
                    }}
                    title="Clear search"
                  >
                    ×
                  </button>
                )}
              </div>
            </form>

            {/* Type Filter */}
            <div className="filter-group">
              <label className="filter-label" style={{ marginRight: '8px' }}>
                Type:
              </label>
              <select
                value={typeFilter}
                onChange={handleTypeFilterChange}
                className="filter-input"
                style={{ minWidth: '160px', width: '160px' }}
              >
                <option value="">All Types</option>
                <option value="ecl_data">ECL Data</option>
                <option value="outcome_events">Outcome Events</option>
                <option value="stage_migration">Stage Migration</option>
                <option value="data_quality">Data Quality</option>
                <option value="parameters">Parameters</option>
                <option value="portfolio">Portfolio</option>
                <option value="gl_data">GL Data</option>
                <option value="overlay">Overlay</option>
              </select>
              {typeFilter && (
                <button
                  type="button"
                  onClick={() => setTypeFilter('')}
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
                  title="Clear type filter"
                >
                  ×
                </button>
              )}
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
                <option value="uploaded">Uploaded</option>
                <option value="processing">Processing</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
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
            {error?.message || 'Failed to load data files.'}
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
        {filesLoading && dataFiles.length === 0 ? (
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
              Loading data files...
            </p>
          </div>
        ) : (
          <table
            className="ecl-table"
            style={{ fontSize: '0.75rem', width: '100%' }}
          >
            <thead
              style={{
                position: 'sticky',
                top: 0,
                zIndex: 10,
                background: 'var(--sidebar-bg)'
              }}
            >
              <tr>
                <th style={{ padding: '6px 10px' }}>FILE NAME</th>
                <th style={{ padding: '6px 10px' }}>TYPE</th>
                <th style={{ padding: '6px 10px' }}>SIZE</th>
                <th style={{ padding: '6px 10px' }}>STATUS</th>
                <th style={{ padding: '6px 10px' }}>UPLOADED AT</th>
                <th style={{ padding: '6px 10px' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {pageFiles.map((file, index) => (
                <tr
                  key={file.id}
                  style={{
                    height: '32px',
                    backgroundColor:
                      index % 2 === 0 ? '#fafafa' : '#f3f4f6'
                  }}
                >
                  <td style={{ padding: '4px 10px' }}>{file.filename}</td>
                  <td style={{ padding: '4px 10px' }}>
                    {getFileTypeLabel(file.file_type)}
                  </td>
                  <td style={{ padding: '4px 10px' }}>
                    {formatSize(file.file_size)}
                  </td>
                  <td style={{ padding: '4px 10px' }}>
                    <span
                      className={`status-badge ${(file.status || '').toLowerCase() === 'completed'
                          ? 'status-badge-success'
                          : (file.status || '').toLowerCase() === 'failed'
                            ? 'status-badge-error'
                            : 'status-badge-neutral'
                        }`}
                    >
                      {file.status || 'Unknown'}
                    </span>
                  </td>
                  <td style={{ padding: '4px 10px' }}>
                    {formatDateTime(file.uploaded_at)}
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
                        onClick={() => handleViewRecord(file)}
                        style={{
                          color: '#2563eb',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 0
                        }}
                        title="View file details"
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleProcess(file)}
                        style={{
                          color: '#16a34a',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 0
                        }}
                        title="Process file"
                        disabled={processMutation.isLoading}
                      >
                        {processMutation.isLoading ? (
                          <Loader2 size={16} className="button-icon spinning" />
                        ) : (
                          <Upload size={16} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClick(file)}
                        style={{
                          color: '#dc2626',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 0
                        }}
                        title="Delete file"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {/* Empty placeholder rows to always show 25 rows */}
              {Array.from({
                length: Math.max(0, limit - pageFiles.length)
              }).map((_, index) => (
                <tr
                  key={`empty-${index}`}
                  style={{
                    height: '32px',
                    backgroundColor:
                      (pageFiles.length + index) % 2 === 0
                        ? '#fafafa'
                        : '#f3f4f6'
                  }}
                >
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

      {/* Pagination Footer */}
      <div className="ecl-table-footer" style={{ flexShrink: 0 }}>
        <div className="table-footer-left">
          Showing {displayStart} to {displayEnd} of {totalFiles || 0} results.
        </div>
        <div className="table-footer-right">
          {!activeSearchTerm && totalPages > 1 && (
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
          {!activeSearchTerm && totalPages <= 1 && (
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

      {/* View File Modal */}
      {showViewModal && selectedRecord && (
        <div
          className="modal-overlay"
          onClick={() => setShowViewModal(false)}
        >
          <div
            className="modal-dialog"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '700px' }}
          >
            <div className="modal-header">
              <h3 className="modal-title">
                File Details - {selectedRecord.filename}
              </h3>
              <button
                className="modal-close-btn"
                onClick={() => setShowViewModal(false)}
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <div className="modal-body">
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '24px'
                }}
              >
                <div>
                  <h4
                    style={{
                      margin: 0,
                      fontSize: '0.95rem',
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      marginBottom: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <Info style={{ color: '#2563eb' }} size={16} />
                    File Information
                  </h4>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '20px 30px'
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          marginBottom: '6px'
                        }}
                      >
                        File Name
                      </div>
                      <div
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--text-primary)'
                        }}
                      >
                        {selectedRecord.filename || 'N/A'}
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          marginBottom: '6px'
                        }}
                      >
                        Type
                      </div>
                      <div
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--text-primary)'
                        }}
                      >
                        {getFileTypeLabel(selectedRecord.file_type) || 'N/A'}
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          marginBottom: '6px'
                        }}
                      >
                        Size
                      </div>
                      <div
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--text-primary)'
                        }}
                      >
                        {formatSize(selectedRecord.file_size) || 'N/A'}
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          marginBottom: '6px'
                        }}
                      >
                        Status
                      </div>
                      <div
                        style={{
                          fontSize: '0.85rem',
                          color:
                            (selectedRecord.status || '').toLowerCase() ===
                              'completed'
                              ? '#10b981'
                              : (selectedRecord.status || '').toLowerCase() ===
                                'failed'
                                ? '#ef4444'
                                : 'var(--text-primary)',
                          fontWeight: 600
                        }}
                      >
                        {selectedRecord.status || 'Unknown'}
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          marginBottom: '6px'
                        }}
                      >
                        Uploaded At
                      </div>
                      <div
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--text-primary)'
                        }}
                      >
                        {formatDateTime(selectedRecord.uploaded_at) || 'N/A'}
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          marginBottom: '6px'
                        }}
                      >
                        Processed At
                      </div>
                      <div
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--text-primary)'
                        }}
                      >
                        {formatDateTime(selectedRecord.processed_at) || 'N/A'}
                      </div>
                    </div>

                    <div style={{ gridColumn: '1 / -1' }}>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          marginBottom: '6px'
                        }}
                      >
                        File Path
                      </div>
                      <div
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--text-primary)',
                          wordBreak: 'break-all'
                        }}
                      >
                        {selectedRecord.file_path || 'N/A'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="modal-btn modal-btn-cancel"
                onClick={() => setShowViewModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && fileToDelete && (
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
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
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
                    Are you sure you want to delete this file?
                  </p>
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.75rem',
                      color: 'var(--text-secondary)'
                    }}
                  >
                    This action cannot be undone.
                  </p>
                </div>
              </div>

              <div
                style={{
                  padding: '12px',
                  background: '#f9fafb',
                  borderRadius: '4px',
                  border: '1px solid #e5e7eb'
                }}
              >
                <div
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    marginBottom: '6px'
                  }}
                >
                  File Information
                </div>
                <div
                  style={{
                    fontSize: '0.85rem',
                    color: 'var(--text-primary)'
                  }}
                >
                  <strong>Name:</strong> {fileToDelete.filename}
                </div>
                <div
                  style={{
                    fontSize: '0.85rem',
                    color: 'var(--text-primary)'
                  }}
                >
                  <strong>Type:</strong> {getFileTypeLabel(fileToDelete.file_type)}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="modal-btn modal-btn-cancel"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleteMutation.isLoading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="modal-btn modal-btn-delete"
                onClick={handleConfirmDelete}
                disabled={deleteMutation.isLoading}
              >
                {deleteMutation.isLoading ? 'Deleting...' : 'Delete File'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
