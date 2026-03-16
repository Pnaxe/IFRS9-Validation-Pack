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

export default function EADVSEOPVarianceReport() {
  const [ficMisDate, setFicMisDate] = useState(new Date())
  const [runKey, setRunKey] = useState(1)
  const [applied, setApplied] = useState(null)

  const params = applied
    ? { fic_mis_date: format(applied.ficMisDate, 'yyyy-MM-dd'), run_key: applied.runKey }
    : null

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['ead-vs-eop-variance-report', params],
    queryFn: () => getECLAnalysisReport(params),
    enabled: !!params,
  })

  return (
    <div className="reports-container" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: '100%', overflow: 'auto' }}>
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">EAD vs EOP Variance Report</h2>
          <p className="report-subtitle">Compares EOP carrying amount vs EAD and highlights top account-level variances.</p>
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="stage-migration-table-card">
            <div className="card-header"><h2>Variance Summary</h2></div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead><tr><th>Total EOP</th><th>Total EAD</th><th>Total Variance</th><th>Variance %</th><th>EAD {'>'} EOP</th><th>EOP {'>'} EAD</th></tr></thead>
                <tbody>
                  <tr>
                    <td style={{ textAlign: 'right' }}>{fmt(data.ead_vs_eop.total_carrying_amount)}</td>
                    <td style={{ textAlign: 'right' }}>{fmt(data.ead_vs_eop.total_ead)}</td>
                    <td style={{ textAlign: 'right' }}>{fmt(data.ead_vs_eop.total_variance)}</td>
                    <td style={{ textAlign: 'right' }}>{fmt(data.ead_vs_eop.variance_pct)}%</td>
                    <td>{data.ead_vs_eop.ead_higher_accounts}</td>
                    <td>{data.ead_vs_eop.eop_higher_accounts}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="stage-migration-table-card">
            <div className="card-header"><h2>Top Account Variances</h2></div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead><tr><th>Account</th><th>Customer</th><th>EOP</th><th>EAD</th><th>Variance</th></tr></thead>
                <tbody>
                  {data.ead_vs_eop_top.map((r, i) => (
                    <tr key={`${r.account_number}-${i}`}>
                      <td>{r.account_number}</td>
                      <td>{r.customer_name}</td>
                      <td style={{ textAlign: 'right' }}>{fmt(r.carrying_amount)}</td>
                      <td style={{ textAlign: 'right' }}>{fmt(r.ead)}</td>
                      <td style={{ textAlign: 'right' }}>{fmt(r.variance_ead_vs_eop)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
