import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { getSourceStatus } from '../api/api'
import './DataManagement.css'

export default function DataManagement() {
  const [searchParams] = useSearchParams()

  const {
    data: sourceStatus,
    isLoading: sourceLoading,
    isError: sourceError,
    error: sourceErr
  } = useQuery({
    queryKey: ['source-table-status'],
    queryFn: () => getSourceStatus(),
    retry: false
  })

  const activeTab = useMemo(() => {
    const t = searchParams.get('tab') || 'uploadHistory'
    return t === 'currentData' ? 'currentData' : 'uploadHistory'
  }, [searchParams])

  const sourceTables = Array.isArray(sourceStatus?.source_tables) ? sourceStatus.source_tables : []
  const sourceUploads = Array.isArray(sourceStatus?.upload_history) ? sourceStatus.upload_history : []
  const dimRuns = Array.isArray(sourceStatus?.dim_runs) ? sourceStatus.dim_runs : []
  const totalSourceRows = sourceTables.reduce((sum, t) => sum + (t.row_count || 0), 0)

  const allFicDates = useMemo(() => {
    const dates = new Set()
    sourceTables.forEach((t) => {
      const runs = Array.isArray(t.recent_runs) ? t.recent_runs : []
      runs.forEach((r) => {
        if (r.fic_mis_date) {
          dates.add(String(r.fic_mis_date))
        }
      })
    })
    return Array.from(dates).sort((a, b) => b.localeCompare(a))
  }, [sourceTables])

  const [selectedSourceDate, setSelectedSourceDate] = useState(null)

  useEffect(() => {
    if (allFicDates.length === 0) return
    if (!selectedSourceDate || !allFicDates.includes(selectedSourceDate)) {
      setSelectedSourceDate(allFicDates[0])
    }
  }, [allFicDates, selectedSourceDate])

  const tablesWithSelected = useMemo(() => {
    const selectedRunKey = selectedSourceDate
      ? (dimRuns.find((r) => String(r.fic_mis_date) === selectedSourceDate)?.latest_run_key ?? null)
      : null

    return sourceTables.map((t) => {
      const runs = Array.isArray(t.recent_runs) ? t.recent_runs : []
      let sel = 0
      if (selectedSourceDate) {
        sel = runs
          .filter((r) => String(r.fic_mis_date) === selectedSourceDate)
          .reduce((sum, r) => sum + (r.row_count || 0), 0)
      }
      return {
        ...t,
        selected_rows: sel,
        selected_run_key: selectedRunKey
      }
    })
  }, [dimRuns, sourceTables, selectedSourceDate])

  const totalSelectedRows = tablesWithSelected.reduce((sum, t) => sum + (t.selected_rows || 0), 0)

  const formatDateTime = (value) => {
    if (!value) return '-'
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return String(value)
    return d.toLocaleString()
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
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">Data Management</h2>
          <p className="report-subtitle">
            Source staging-table status and upload/process history.
          </p>
        </div>
      </div>

      {activeTab === 'currentData' && (
        <div className="filters-container" style={{ flexShrink: 0, paddingBottom: '10px' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '10px',
              marginBottom: '10px'
            }}
          >
            <div className="report-content-container" style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Source Tables</div>
              <div style={{ fontSize: '1rem', fontWeight: 700 }}>{sourceTables.length}</div>
            </div>
            <div className="report-content-container" style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Total Source Rows</div>
              <div style={{ fontSize: '1rem', fontWeight: 700 }}>
                {totalSourceRows.toLocaleString('en-US')}
              </div>
            </div>
            <div className="report-content-container" style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Rows for Selected Date</div>
              <div style={{ fontSize: '1rem', fontWeight: 700 }}>
                {totalSelectedRows.toLocaleString('en-US')}
              </div>
            </div>
            <div className="report-content-container" style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>FIC MIS Date</div>
              <div>
                <select
                  value={selectedSourceDate || ''}
                  onChange={(e) => setSelectedSourceDate(e.target.value || null)}
                  className="filter-input"
                  style={{ fontSize: '0.78rem', height: '28px', padding: '2px 8px' }}
                >
                  {allFicDates.length === 0 && <option value="">No dates</option>}
                  {allFicDates.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {(sourceError || sourceErr) && (
            <div className="error-display">
              {sourceErr?.message || 'Failed to load source table status.'}
            </div>
          )}

          <div
            className="report-content-container ecl-table-container"
            style={{ maxHeight: '460px', overflow: 'auto', marginBottom: '10px' }}
          >
            <table className="ecl-table" style={{ fontSize: '0.72rem', width: '100%' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 5, background: 'var(--sidebar-bg)' }}>
                <tr>
                  <th style={{ padding: '6px 10px' }}>SOURCE TABLE</th>
                  <th style={{ padding: '6px 10px', textAlign: 'right' }}>ROWS (SELECTED DATE)</th>
                  <th style={{ padding: '6px 10px', textAlign: 'right' }}>TOTAL ROWS</th>
                  <th style={{ padding: '6px 10px' }}>LATEST FIC MIS DATE</th>
                  <th style={{ padding: '6px 10px', textAlign: 'right' }}>LATEST RUN</th>
                  <th style={{ padding: '6px 10px' }}>LAST LOADED</th>
                  <th style={{ padding: '6px 10px' }}>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {sourceLoading ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '10px' }}>Loading source status...</td>
                  </tr>
                ) : tablesWithSelected.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '10px' }}>No source staging tables found.</td>
                  </tr>
                ) : (
                  tablesWithSelected.map((row, idx) => (
                    <tr key={`${row.table_name}-${idx}`}>
                      <td style={{ padding: '4px 10px' }}>{row.table_name}</td>
                      <td style={{ padding: '4px 10px', textAlign: 'right' }}>
                        {row.selected_rows
                          ? row.selected_rows.toLocaleString('en-US')
                          : (selectedSourceDate && row.has_fic_mis_date) ? '0' : '-'}
                      </td>
                      <td style={{ padding: '4px 10px', textAlign: 'right' }}>
                        {(row.row_count || 0).toLocaleString('en-US')}
                      </td>
                      <td style={{ padding: '4px 10px' }}>{selectedSourceDate || row.latest_fic_mis_date || '-'}</td>
                      <td style={{ padding: '4px 10px', textAlign: 'right' }}>{row.selected_run_key ?? '-'}</td>
                      <td style={{ padding: '4px 10px' }}>{formatDateTime(row.last_loaded_at)}</td>
                      <td style={{ padding: '4px 10px' }}>
                        <span className={`status-badge ${row.status === 'Fresh' ? 'status-badge-success' : row.status === 'Stale' ? 'status-badge-error' : 'status-badge-neutral'}`}>
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'uploadHistory' && (
        <div className="filters-container" style={{ flexShrink: 0 }}>
          {(sourceError || sourceErr) && (
            <div className="error-display">
              {sourceErr?.message || 'Failed to load upload history.'}
            </div>
          )}

          <div
            className="report-content-container ecl-table-container"
            style={{ maxHeight: '460px', overflow: 'auto', marginBottom: '10px' }}
          >
            <table className="ecl-table" style={{ fontSize: '0.72rem', width: '100%' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 5, background: 'var(--sidebar-bg)' }}>
                <tr>
                  <th style={{ padding: '6px 10px' }}>UPLOAD TABLE</th>
                  <th style={{ padding: '6px 10px' }}>FILE</th>
                  <th style={{ padding: '6px 10px', textAlign: 'right' }}>TOTAL</th>
                  <th style={{ padding: '6px 10px', textAlign: 'right' }}>PROCESSED</th>
                  <th style={{ padding: '6px 10px' }}>STATUS</th>
                  <th style={{ padding: '6px 10px' }}>UPDATED</th>
                </tr>
              </thead>
              <tbody>
                {sourceLoading ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '10px' }}>Loading upload history...</td>
                  </tr>
                ) : sourceUploads.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '10px' }}>No upload/process history found for staging tables.</td>
                  </tr>
                ) : (
                  sourceUploads.slice(0, 100).map((u, idx) => (
                    <tr key={`${u.upload_table}-${u.upload_id}-${idx}`}>
                      <td style={{ padding: '4px 10px' }}>{u.upload_table}</td>
                      <td style={{ padding: '4px 10px' }}>{u.file_name || '-'}</td>
                      <td style={{ padding: '4px 10px', textAlign: 'right' }}>{(u.total_rows || 0).toLocaleString('en-US')}</td>
                      <td style={{ padding: '4px 10px', textAlign: 'right' }}>{(u.processed_rows || 0).toLocaleString('en-US')}</td>
                      <td style={{ padding: '4px 10px' }}>
                        <span className={`status-badge ${(u.status || '').toLowerCase() === 'completed' ? 'status-badge-success' : (u.status || '').toLowerCase() === 'failed' ? 'status-badge-error' : 'status-badge-neutral'}`}>
                          {u.status || 'Unknown'}
                        </span>
                      </td>
                      <td style={{ padding: '4px 10px' }}>{formatDateTime(u.updated_at || u.created_at)}</td>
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
