import { useState, forwardRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { Calendar, Play } from 'lucide-react'
import { getECLAnalysisReport } from '../api/api'
import './DataManagement.css'
import './StageMigration.css'

const DateInputWithIcon = forwardRef(({ value, onClick }, ref) => (
  <div className="date-input-with-icon">
    <input ref={ref} value={value} onClick={onClick} readOnly className="filter-input" />
    <Calendar size={16} className="date-input-icon" onClick={onClick} aria-hidden />
  </div>
))

const fmt = (v) => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function CurrencyExposureReport() {
  const [ficMisDate, setFicMisDate] = useState(new Date())
  const [runKey, setRunKey] = useState(1)
  const [applied, setApplied] = useState(null)

  const params = applied
    ? { fic_mis_date: format(applied.ficMisDate, 'yyyy-MM-dd'), run_key: applied.runKey }
    : null

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['currency-exposure-report', params],
    queryFn: () => getECLAnalysisReport(params),
    enabled: !!params,
  })

  return (
    <div className="reports-container" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: '100%', overflow: 'auto' }}>
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">Currency Exposure Report</h2>
          <p className="report-subtitle">ECL exposure grouped by currency for the selected FIC MIS date and run key.</p>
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
          <button type="button" onClick={() => setApplied({ ficMisDate, runKey: Number(runKey) || 1 })} className="btn-checklist">
            <Play size={16} />
            Execute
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
        <div className="stage-migration-table-card">
          <div className="card-header"><h2>Currency Exposure</h2></div>
          <div className="table-wrap">
            <table className="ecl-table">
              <thead><tr><th>Currency</th><th>Accounts</th><th>Carrying Amount</th><th>EAD</th><th>12M ECL</th><th>Lifetime ECL</th></tr></thead>
              <tbody>
                {data.currency_exposure.map((r, i) => (
                  <tr key={`${r.name}-${i}`}>
                    <td>{r.name}</td>
                    <td>{r.accounts}</td>
                    <td style={{ textAlign: 'right' }}>{fmt(r.carrying_amount)}</td>
                    <td style={{ textAlign: 'right' }}>{fmt(r.ead)}</td>
                    <td style={{ textAlign: 'right' }}>{fmt(r.ecl_12m)}</td>
                    <td style={{ textAlign: 'right' }}>{fmt(r.ecl_lifetime)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
