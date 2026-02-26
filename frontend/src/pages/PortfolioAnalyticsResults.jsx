import { useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import {
  getTopECLDrivers,
  getHighRiskSectors,
  getWatchlistExposures,
  getRestructuredBook,
  getConcentrationRisk
} from '../api/api'
import { formatPercent } from '../utils/format'
import './DataManagement.css'
import './PortfolioAnalytics.css'

export default function PortfolioAnalyticsResults() {
  const [searchParams] = useSearchParams()
  const current_period_date = searchParams.get('current_period_date') || ''
  const current_run_key = searchParams.get('current_run_key') || '1'

  const params = {
    current_period_date,
    current_run_key: Number(current_run_key) || 1
  }

  const {
    data: topDrivers,
    isLoading: driversLoading,
    isError: driversError,
    error: driversErr
  } = useQuery({
    queryKey: ['top-ecl-drivers-results', params],
    queryFn: () => getTopECLDrivers({ ...params, limit: 20 }),
    enabled: !!current_period_date
  })

  const {
    data: highRiskSectors,
    isLoading: sectorsLoading,
    isError: sectorsError,
    error: sectorsErr
  } = useQuery({
    queryKey: ['high-risk-sectors-results', params],
    queryFn: () => getHighRiskSectors(params),
    enabled: !!current_period_date
  })

  const {
    data: watchlist,
    isLoading: watchlistLoading,
    isError: watchlistError,
    error: watchlistErr
  } = useQuery({
    queryKey: ['watchlist-exposures-results', params],
    queryFn: () => getWatchlistExposures(params),
    enabled: !!current_period_date
  })

  useQuery({
    queryKey: ['restructured-book-results', params],
    queryFn: () => getRestructuredBook(params),
    enabled: !!current_period_date
  })

  const {
    data: concentration,
    isLoading: concentrationLoading,
    isError: concentrationError,
    error: concentrationErr
  } = useQuery({
    queryKey: ['concentration-risk-results', params],
    queryFn: () => getConcentrationRisk(params),
    enabled: !!current_period_date
  })

  const isLoading = driversLoading || sectorsLoading || watchlistLoading || concentrationLoading
  const isError = driversError || sectorsError || watchlistError || concentrationError
  const error = driversErr || sectorsErr || watchlistErr || concentrationErr

  return (
    <div
      className="portfolio-analytics-page reports-container"
      style={{
        height: '100%',
        maxHeight: '100%',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative'
      }}
    >
      {/* Header – results view */}
      <div className="report-header" style={{ flexShrink: 0 }}>
        <div className="report-header-content">
          <h2 className="report-title">Portfolio Analytics &amp; Risk Intelligence – Results</h2>
          <p className="report-subtitle">
            Top ECL drivers, high-risk sectors, watchlist exposures and concentration risk for the selected run.
          </p>
        </div>
        <div className="report-header-right" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Link to="/portfolio-analytics" className="btn-checklist ecl-movement-results-back-btn">
            <ArrowLeft size={16} />
            Back to Portfolio Analytics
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
                <strong>Run Key:</strong> {current_run_key}
              </span>
            </div>
          </div>
        </div>
      )}

      {!current_period_date ? (
        <div className="portfolio-analytics-state">
          No parameters provided. Execute from the Portfolio Analytics page to view results.
        </div>
      ) : (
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
          {isLoading ? (
            <div className="portfolio-analytics-state">Loading results...</div>
          ) : isError ? (
            <div className="ecl-movement-results-error">Failed to load results: {error?.message}</div>
          ) : (
            <>
              {/* Top 20 ECL Drivers */}
              <div className="portfolio-analytics-table-card">
            <div className="card-header">
              <h2>Top 20 ECL Drivers</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Account Number</th>
                    <th>Customer Name</th>
                    <th>Portfolio</th>
                    <th style={{ textAlign: 'center' }}>Stage</th>
                    <th style={{ textAlign: 'right' }}>EAD</th>
                    <th style={{ textAlign: 'right' }}>ECL</th>
                    <th style={{ textAlign: 'right' }}>ECL % of Total</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {topDrivers?.map((driver, idx) => (
                    <tr key={idx}>
                      <td>{driver.rank}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{driver.account_number}</td>
                      <td>{driver.customer_name}</td>
                      <td>{driver.portfolio}</td>
                      <td style={{ textAlign: 'center' }}>Stage {driver.stage}</td>
                      <td style={{ textAlign: 'right' }}>
                        {driver.ead?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {driver.ecl?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(driver.ecl_pct_of_total)}</td>
                      <td>
                        <span className="portfolio-analytics-badge portfolio-analytics-badge-blue">{driver.reason}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

              {/* High-Risk Sectors */}
              <div className="portfolio-analytics-table-card">
            <div className="card-header">
              <h2>High-Risk Sectors</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Sector</th>
                    <th style={{ textAlign: 'right' }}>Exposure Count</th>
                    <th style={{ textAlign: 'right' }}>Total EAD</th>
                    <th style={{ textAlign: 'right' }}>Total ECL</th>
                    <th style={{ textAlign: 'right' }}>ECL %</th>
                    <th style={{ textAlign: 'right' }}>Avg PD</th>
                    <th style={{ textAlign: 'right' }}>Avg LGD</th>
                    <th style={{ textAlign: 'center' }}>Trend</th>
                  </tr>
                </thead>
                <tbody>
                  {highRiskSectors?.map((sector, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{sector.sector}</td>
                      <td style={{ textAlign: 'right' }}>{sector.exposure_count}</td>
                      <td style={{ textAlign: 'right' }}>
                        {sector.total_ead?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {sector.total_ecl?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(sector.ecl_pct)}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(sector.avg_pd)}</td>
                      <td style={{ textAlign: 'right' }}>{formatPercent(sector.avg_lgd)}</td>
                      <td style={{ textAlign: 'center' }}>{sector.trend}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

              {/* Watchlist Exposures */}
              <div className="portfolio-analytics-table-card">
            <div className="card-header">
              <h2>Watchlist Exposures</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Account Number</th>
                    <th>Customer Name</th>
                    <th>Watchlist Reason</th>
                    <th style={{ textAlign: 'right' }}>Exposure</th>
                    <th style={{ textAlign: 'right' }}>ECL</th>
                    <th style={{ textAlign: 'right' }}>Days on Watchlist</th>
                    <th>Action Required</th>
                  </tr>
                </thead>
                <tbody>
                  {watchlist?.map((item, idx) => (
                    <tr key={idx}>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{item.account_number}</td>
                      <td>{item.customer_name}</td>
                      <td>
                        <span className="portfolio-analytics-badge portfolio-analytics-badge-red">
                          {item.watchlist_reason}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {item.exposure?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {item.ecl?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>{item.days_on_watchlist}</td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{item.action_required}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

              {/* Concentration Risk */}
              <div className="portfolio-analytics-table-card">
            <div className="card-header">
              <h2>Concentration Risk Analysis</h2>
            </div>
            <div className="table-wrap">
              <table className="ecl-table">
                <thead>
                  <tr>
                    <th>Concentration Metric</th>
                    <th style={{ textAlign: 'right' }}>Current</th>
                    <th style={{ textAlign: 'right' }}>Limit</th>
                    <th style={{ textAlign: 'right' }}>% of Limit</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {concentration?.map((risk, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{risk.concentration_metric}</td>
                      <td style={{ textAlign: 'right' }}>
                        {risk.current?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {risk.limit?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '-'}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatPercent(risk.pct_of_limit)}</td>
                      <td style={{ textAlign: 'center' }}>{risk.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

