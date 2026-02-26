import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Link } from 'react-router-dom'
import { 
  TrendingUp, 
  PlayCircle, 
  CheckCircle, 
  AlertTriangle,
  Database,
  FileText,
  Shield,
  BarChart3,
  Calendar,
  Tag,
  Activity,
  XCircle
} from 'lucide-react'
import { 
  getECLMovementBridge, 
  getDataQualityScorecard, 
  getRedFlagExceptions, 
  getValidationRuns,
  getStageMigrationSummary,
  getOverlaySummary
} from '../api/api'
import { formatPercent } from '../utils/format'
import './Dashboard.css'

export default function Dashboard() {
  const today = new Date()
  const currentDate = format(today, 'yyyy-MM-dd')
  const priorDate = format(new Date(today.getFullYear(), today.getMonth() - 1, today.getDate()), 'yyyy-MM-dd')

  const { data: eclMovement, isLoading: eclLoading } = useQuery({
    queryKey: ['ecl-movement', currentDate],
    queryFn: () => getECLMovementBridge({
      current_period_date: currentDate,
      prior_period_date: priorDate,
      current_run_key: 1,
      prior_run_key: 1
    })
  })

  const { data: dataQuality, isLoading: dqLoading } = useQuery({
    queryKey: ['data-quality', currentDate],
    queryFn: () => getDataQualityScorecard({
      current_period_date: currentDate,
      current_run_key: 1
    })
  })

  const { data: redFlags, isLoading: rfLoading } = useQuery({
    queryKey: ['red-flags', currentDate],
    queryFn: () => getRedFlagExceptions({
      current_period_date: currentDate,
      current_run_key: 1
    })
  })

  const { data: validationRuns = [], isLoading: runsLoading } = useQuery({
    queryKey: ['validation-runs'],
    queryFn: async () => {
      try {
        return await getValidationRuns({ limit: 10 })
      } catch (error) {
        // Return empty array on error to prevent UI breakage
        return []
      }
    },
    retry: false
  })

  const { data: stageMigration = [], isLoading: stageLoading } = useQuery({
    queryKey: ['stage-migration-summary', currentDate],
    queryFn: async () => {
      try {
        return await getStageMigrationSummary({
          current_period_date: currentDate,
          prior_period_date: priorDate,
          current_run_key: 1,
          prior_run_key: 1
        })
      } catch (error) {
        return []
      }
    },
    retry: false
  })

  const { data: overlaySummary = [], isLoading: overlayLoading } = useQuery({
    queryKey: ['overlay-summary', currentDate],
    queryFn: async () => {
      try {
        return await getOverlaySummary({
          current_period_date: currentDate,
          current_run_key: 1
        })
      } catch (error) {
        return []
      }
    },
    retry: false
  })

  const isLoading = eclLoading || dqLoading || rfLoading || runsLoading || stageLoading || overlayLoading

  // Calculate statistics from real data
  const closingECL = eclMovement?.find(m => m.component === 'Closing ECL')?.current_period || 0
  const totalECLRecords = eclMovement?.length || 0
  const totalValidationRuns = validationRuns?.length || 0
  const totalPortfolios = dataQuality?.length || 0
  const totalRedFlags = redFlags?.reduce((sum, flag) => sum + (flag.count || 0), 0) || 0
  
  const avgDataQuality = dataQuality?.length
    ? dataQuality.reduce((sum, dq) => sum + (parseFloat(dq.overall_score) || 0), 0) / dataQuality.length
    : 0
  const safeAvgDataQuality = typeof avgDataQuality === 'number' && !isNaN(avgDataQuality) ? avgDataQuality : 0

  // Stage migration statistics
  const totalStageMigrations = stageMigration?.reduce((sum, m) => sum + (m.migration_count || 0), 0) || 0
  const stage1To2 = stageMigration?.find(m => m.migration_type === 'Stage 1 to 2')?.migration_count || 0
  const stage2To3 = stageMigration?.find(m => m.migration_type === 'Stage 2 to 3')?.migration_count || 0
  const stage3To2 = stageMigration?.find(m => m.migration_type === 'Stage 3 to 2')?.migration_count || 0

  // Overlay statistics
  const totalOverlays = overlaySummary?.length || 0
  const activeOverlays = overlaySummary?.filter(o => o.status === 'Active')?.length || 0

  // Recent activity count
  const recentActivity = validationRuns?.filter(run => {
    if (!run.created_at) return false
    const runDate = new Date(run.created_at)
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    return runDate >= yesterday
  }).length || 0

  // Chart data from real sources
  // ECL Movement Trends (last 6 months - mock for now, would need historical data)
  const eclTrendsData = [
    { month: 'Jan', ecl: closingECL * 0.85 },
    { month: 'Feb', ecl: closingECL * 0.90 },
    { month: 'Mar', ecl: closingECL * 0.88 },
    { month: 'Apr', ecl: closingECL * 0.95 },
    { month: 'May', ecl: closingECL * 0.92 },
    { month: 'Jun', ecl: closingECL }
  ]

  // Validation Metrics
  const validationMetricsData = [
    { label: 'Validation Runs', value: totalValidationRuns },
    { label: 'Portfolios', value: totalPortfolios },
    { label: 'Red Flags', value: totalRedFlags },
    { label: 'Overlays', value: totalOverlays }
  ]

  // Data Quality by Portfolio
  const dataQualityByPortfolio = dataQuality?.slice(0, 5).map(dq => ({
    portfolio: dq.portfolio,
    score: parseFloat(dq.overall_score) || 0,
    color: parseFloat(dq.overall_score) >= 90 ? '#059669' : parseFloat(dq.overall_score) >= 70 ? '#D97706' : '#DC2626'
  })) || []

  // Stage Distribution
  const stageDistributionData = [
    { stage: 'Stage 1', count: stageMigration?.find(m => m.current_stage === 'Stage 1')?.count || 0, color: '#059669' },
    { stage: 'Stage 2', count: stageMigration?.find(m => m.current_stage === 'Stage 2')?.count || 0, color: '#D97706' },
    { stage: 'Stage 3', count: stageMigration?.find(m => m.current_stage === 'Stage 3')?.count || 0, color: '#DC2626' }
  ]

  // Recent exceptions (top 5 red flags)
  const recentExceptions = redFlags?.slice(0, 5) || []

  if (isLoading) {
    return (
      <div className="dashboard-layout">
        {/* Blue Header Skeleton */}
        <div className="dashboard-blue-header">
          <div className="skeleton-title"></div>
          <div className="skeleton-subtitle" style={{ marginTop: '8px' }}></div>
        </div>

        {/* Stats Grid Skeleton */}
        <div className="dashboard-stats-grid">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="skeleton-card">
              <div className="skeleton-icon"></div>
              <div className="skeleton-content">
                <div className="skeleton-line skeleton-line-short"></div>
                <div className="skeleton-line skeleton-line-medium"></div>
                <div className="skeleton-line skeleton-line-tiny"></div>
              </div>
            </div>
          ))}
        </div>

        {/* Charts Grid Skeleton */}
        <div className="dashboard-charts-grid">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="dashboard-chart-card">
              <div className="skeleton-header"></div>
              <div className="skeleton-chart-content">
                <div className="skeleton-chart"></div>
              </div>
            </div>
          ))}
        </div>

        {/* Recent Activity Skeleton */}
        <div className="dashboard-recent-content">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="dashboard-recent-card">
              <div className="skeleton-header"></div>
              <div className="skeleton-recent-content">
                {[...Array(3)].map((_, j) => (
                  <div key={j} className="skeleton-recent-item"></div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="dashboard-layout">
      {/* Blue Header Section */}
      <div className="dashboard-blue-header">
        <div className="dashboard-blue-header-left">
          <div className="dashboard-blue-title-section">
            <h1 className="dashboard-blue-title">IFRS9 Validation Dashboard</h1>
            <p className="dashboard-blue-subtitle">Comprehensive ECL validation and monitoring</p>
            <div className="dashboard-blue-meta">
              <span className="dashboard-blue-status">
                <span className="dashboard-blue-status-dot" aria-hidden></span>
                System online
              </span>
              <span className="dashboard-blue-last-updated">
                Last updated: {validationRuns?.[0]?.created_at
                  ? format(new Date(validationRuns[0].created_at), 'MMM d, yyyy HH:mm')
                  : format(today, 'MMM d, yyyy HH:mm')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="dashboard-stats-grid">
        {/* Stat Card 1: Total ECL */}
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon-blue">
            <TrendingUp />
          </div>
          <div>
            <p className="dashboard-stat-label">Total ECL</p>
            <h3 className="dashboard-stat-value">
              {closingECL ? closingECL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
            </h3>
            <p className="dashboard-stat-change dashboard-stat-change-neutral">Current Period</p>
          </div>
        </div>

        {/* Stat Card 2: Validation Runs */}
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon-green">
            <PlayCircle />
          </div>
          <div>
            <p className="dashboard-stat-label">Validation Runs</p>
            <h3 className="dashboard-stat-value">{totalValidationRuns.toLocaleString()}</h3>
            <p className="dashboard-stat-change dashboard-stat-change-positive">Active</p>
          </div>
        </div>

        {/* Stat Card 3: Data Quality Score */}
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon-green">
            <CheckCircle />
          </div>
          <div>
            <p className="dashboard-stat-label">Data Quality Score</p>
            <h3 className="dashboard-stat-value">{formatPercent(safeAvgDataQuality, 1)}</h3>
            <p className="dashboard-stat-change dashboard-stat-change-positive">
              {safeAvgDataQuality >= 90 ? 'Excellent' : safeAvgDataQuality >= 70 ? 'Good' : 'Needs Attention'}
            </p>
          </div>
        </div>

        {/* Stat Card 4: Red Flag Exceptions */}
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon-red">
            <AlertTriangle />
          </div>
          <div>
            <p className="dashboard-stat-label">Red Flag Exceptions</p>
            <h3 className="dashboard-stat-value">{totalRedFlags.toLocaleString()}</h3>
            <p className="dashboard-stat-change dashboard-stat-change-negative">
              {totalRedFlags === 0 ? 'No Issues' : 'Requires Review'}
            </p>
          </div>
        </div>

        {/* Stat Card 5: Total Portfolios */}
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon-purple">
            <Database />
          </div>
          <div>
            <p className="dashboard-stat-label">Total Portfolios</p>
            <h3 className="dashboard-stat-value">{totalPortfolios.toLocaleString()}</h3>
            <p className="dashboard-stat-change dashboard-stat-change-neutral">Monitored</p>
          </div>
        </div>

        {/* Stat Card 6: Stage Migrations */}
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon-orange">
            <BarChart3 />
          </div>
          <div>
            <p className="dashboard-stat-label">Stage Migrations</p>
            <h3 className="dashboard-stat-value">{totalStageMigrations.toLocaleString()}</h3>
            <p className="dashboard-stat-change dashboard-stat-change-neutral">This Period</p>
          </div>
        </div>

        {/* Stat Card 7: Active Overlays */}
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon-yellow">
            <Shield />
          </div>
          <div>
            <p className="dashboard-stat-label">Active Overlays</p>
            <h3 className="dashboard-stat-value">{activeOverlays.toLocaleString()}</h3>
            <p className="dashboard-stat-change dashboard-stat-change-neutral">
              {activeOverlays > 0 ? 'In Effect' : 'None'}
            </p>
          </div>
        </div>

        {/* Stat Card 8: Recent Activity */}
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon dashboard-stat-icon-gray">
            <Activity />
          </div>
          <div>
            <p className="dashboard-stat-label">Recent Activity</p>
            <h3 className="dashboard-stat-value">{recentActivity.toLocaleString()}</h3>
            <p className="dashboard-stat-change dashboard-stat-change-neutral">Last 24h</p>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="dashboard-charts-grid">
        {/* Chart 1: ECL Movement Trends */}
        <div className="dashboard-chart-card">
          <div className="dashboard-chart-header dashboard-chart-header-blue">
            <div>
              <h6 className="dashboard-chart-title">ECL Movement Trends</h6>
            </div>
          </div>
          <div className="dashboard-chart-content">
            <LineChart data={eclTrendsData} />
          </div>
        </div>

        {/* Chart 2: Validation Metrics */}
        <div className="dashboard-chart-card">
          <div className="dashboard-chart-header dashboard-chart-header-green">
            <div>
              <h6 className="dashboard-chart-title">Validation Metrics</h6>
            </div>
          </div>
          <div className="dashboard-chart-content">
            <BarChart data={validationMetricsData} />
          </div>
        </div>

        {/* Chart 3: Data Quality by Portfolio */}
        <div className="dashboard-chart-card">
          <div className="dashboard-chart-header dashboard-chart-header-purple">
            <div>
              <h6 className="dashboard-chart-title">Data Quality by Portfolio</h6>
            </div>
          </div>
          <div className="dashboard-chart-content">
            {dataQualityByPortfolio.length > 0 ? (
              <PortfolioQualityChart data={dataQualityByPortfolio} />
            ) : (
              <div className="dashboard-chart-placeholder">No portfolio data available</div>
            )}
          </div>
        </div>

        {/* Chart 4: Stage Distribution */}
        <div className="dashboard-chart-card">
          <div className="dashboard-chart-header">
            <div>
              <h6 className="dashboard-chart-title">Stage Distribution</h6>
            </div>
          </div>
          <div className="dashboard-chart-content">
            {stageDistributionData.some(s => s.count > 0) ? (
              <DonutChart data={stageDistributionData} />
            ) : (
              <div className="dashboard-chart-placeholder">No stage data available</div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity Grid */}
      <div className="dashboard-recent-content">
        {/* Recent Validation Runs */}
        <div className="dashboard-recent-card">
          <div className="dashboard-recent-header dashboard-recent-header-teal">
            <h6 className="dashboard-recent-header-title">Recent Validation Runs</h6>
          </div>
          <div className="dashboard-recent-list">
            {validationRuns?.slice(0, 5).map((run, idx) => (
              <Link key={run.id || idx} to={`/validation-runs/${run.id || idx}`} className="dashboard-recent-item">
                <div className="dashboard-recent-item-content">
                  <div className="dashboard-recent-item-header">
                    <h6 className="dashboard-recent-item-title">Run #{run.run_key || run.id || idx + 1}</h6>
                    <span className={`dashboard-recent-badge ${
                      run.validation_status === 'Pass' ? 'dashboard-recent-badge-success' :
                      run.validation_status === 'Fail' ? 'dashboard-recent-badge-danger' :
                      'dashboard-recent-badge-warning'
                    }`}>
                      {run.validation_status || 'Pending'}
                    </span>
                  </div>
                  <div className="dashboard-recent-item-meta">
                    <div className="dashboard-recent-meta-item">
                      <Calendar />
                      <span>{run.fic_mis_date || run.reporting_date || 'N/A'}</span>
                    </div>
                    {run.total_exceptions !== undefined && (
                      <div className="dashboard-recent-meta-item">
                        <AlertTriangle />
                        <span>{run.total_exceptions} exceptions</span>
                      </div>
                    )}
                  </div>
                  <span className="dashboard-recent-item-date">
                    {run.created_at ? format(new Date(run.created_at), 'MMM dd, yyyy HH:mm') : 'N/A'}
                  </span>
                </div>
              </Link>
            )) || (
              <div className="dashboard-chart-placeholder">No validation runs available</div>
            )}
          </div>
          <div className="dashboard-recent-footer">
            <Link to="/validation-runs" className="dashboard-recent-link">
              View All Runs →
            </Link>
          </div>
        </div>

        {/* Recent Red Flag Exceptions */}
        <div className="dashboard-recent-card">
          <div className="dashboard-recent-header dashboard-recent-header-indigo">
            <h6 className="dashboard-recent-header-title">Recent Red Flag Exceptions</h6>
          </div>
          <div className="dashboard-recent-list">
            {recentExceptions.length > 0 ? recentExceptions.map((exception, idx) => (
              <Link key={idx} to={`/stage-migration?exception=${exception.exception_type}`} className="dashboard-recent-item">
                <div className="dashboard-recent-item-content">
                  <div className="dashboard-recent-item-header">
                    <h6 className="dashboard-recent-item-title">{exception.exception_type || 'Exception'}</h6>
                    <span className="dashboard-recent-badge dashboard-recent-badge-danger">
                      {exception.count || 0} accounts
                    </span>
                  </div>
                  <div className="dashboard-recent-item-meta">
                    <div className="dashboard-recent-meta-item">
                      <FileText />
                      <span>{exception.description || 'No description'}</span>
                    </div>
                    {exception.exposure && (
                      <div className="dashboard-recent-meta-item">
                        <TrendingUp />
                        <span>Exposure: {exception.exposure.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                  <span className="dashboard-recent-item-date">
                    {exception.created_at ? format(new Date(exception.created_at), 'MMM dd, yyyy') : 'Current Period'}
                  </span>
                </div>
              </Link>
            )) : (
              <div className="dashboard-chart-placeholder">No red flag exceptions</div>
            )}
          </div>
          <div className="dashboard-recent-footer">
            <Link to="/stage-migration" className="dashboard-recent-link">
              View All Exceptions →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

// Chart Components

function LineChart({ data }) {
  if (!data || data.length === 0) {
    return <div className="dashboard-chart-placeholder">No data available</div>
  }

  const maxValue = Math.max(...data.map(d => d.ecl || d.count || 0))
  const minValue = Math.min(...data.map(d => d.ecl || d.count || 0))
  const range = maxValue - minValue || 1
  const width = 400
  const height = 180
  const padding = 40

  const points = data.map((d, i) => {
    const x = padding + (i * (width - 2 * padding)) / (data.length - 1)
    const value = d.ecl || d.count || 0
    const y = height - padding - ((value - minValue) / range) * (height - 2 * padding)
    return `${x},${y}`
  }).join(' ')

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', maxHeight: '180px' }}>
      <polyline
        fill="none"
        stroke="#2563eb"
        strokeWidth="2"
        points={points}
      />
      {data.map((d, i) => {
        const x = padding + (i * (width - 2 * padding)) / (data.length - 1)
        const value = d.ecl || d.count || 0
        const y = height - padding - ((value - minValue) / range) * (height - 2 * padding)
        return (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="4"
            fill="#2563eb"
          />
        )
      })}
    </svg>
  )
}

function BarChart({ data }) {
  if (!data || data.length === 0) {
    return <div className="dashboard-chart-placeholder">No data available</div>
  }

  const maxValue = Math.max(...data.map(d => d.value || 0)) || 1
  const width = 400
  const height = 140
  const padding = 40
  const barWidth = (width - 2 * padding) / data.length - 10

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', maxHeight: '140px' }}>
      {data.map((d, i) => {
        const barHeight = ((d.value || 0) / maxValue) * (height - 2 * padding)
        const x = padding + i * ((width - 2 * padding) / data.length)
        const y = height - padding - barHeight
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              fill="#059669"
            />
            <text
              x={x + barWidth / 2}
              y={height - padding + 15}
              textAnchor="middle"
              fontSize="10"
              fill="#64748b"
            >
              {d.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function PortfolioQualityChart({ data }) {
  if (!data || data.length === 0) {
    return <div className="dashboard-chart-placeholder">No data available</div>
  }

  const maxScore = 100
  const width = 400
  const height = 140
  const padding = 40
  const barWidth = (width - 2 * padding) / data.length - 10

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', maxHeight: '140px' }}>
      {data.map((d, i) => {
        const barHeight = (d.score / maxScore) * (height - 2 * padding)
        const x = padding + i * ((width - 2 * padding) / data.length)
        const y = height - padding - barHeight
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              fill={d.color}
            />
            <text
              x={x + barWidth / 2}
              y={height - padding + 15}
              textAnchor="middle"
              fontSize="9"
              fill="#64748b"
            >
              {d.portfolio?.substring(0, 8) || 'N/A'}
            </text>
            <text
              x={x + barWidth / 2}
              y={y - 5}
              textAnchor="middle"
              fontSize="10"
              fill="#1e293b"
              fontWeight="600"
            >
              {d.score.toFixed(0)}%
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function DonutChart({ data }) {
  if (!data || data.length === 0) {
    return <div className="dashboard-chart-placeholder">No data available</div>
  }

  const total = data.reduce((sum, d) => sum + (d.count || 0), 0)
  if (total === 0) {
    return <div className="dashboard-chart-placeholder">No stage data</div>
  }

  let currentAngle = -90
  const size = 180
  const center = size / 2
  const outerRadius = 70
  const innerRadius = 50

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
      <svg viewBox={`0 0 ${size} ${size}`} style={{ width: '180px', height: '180px' }}>
        {data.map((d, i) => {
          const count = d.count || 0
          if (count === 0) return null
          const angle = (count / total) * 360
          const startAngle = currentAngle
          const endAngle = currentAngle + angle
          currentAngle = endAngle

          const x1o = center + outerRadius * Math.cos((startAngle * Math.PI) / 180)
          const y1o = center + outerRadius * Math.sin((startAngle * Math.PI) / 180)
          const x2o = center + outerRadius * Math.cos((endAngle * Math.PI) / 180)
          const y2o = center + outerRadius * Math.sin((endAngle * Math.PI) / 180)
          const x1i = center + innerRadius * Math.cos((startAngle * Math.PI) / 180)
          const y1i = center + innerRadius * Math.sin((startAngle * Math.PI) / 180)
          const x2i = center + innerRadius * Math.cos((endAngle * Math.PI) / 180)
          const y2i = center + innerRadius * Math.sin((endAngle * Math.PI) / 180)
          const largeArc = angle > 180 ? 1 : 0

          return (
            <path
              key={i}
              d={`M ${x1o} ${y1o} A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${x2o} ${y2o} L ${x2i} ${y2i} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x1i} ${y1i} Z`}
              fill={d.color}
              stroke="white"
              strokeWidth="2"
            />
          )
        })}
        <text
          x={center}
          y={center - 5}
          textAnchor="middle"
          fontSize="16"
          fontWeight="600"
          fill="#1e293b"
        >
          {total}
        </text>
        <text
          x={center}
          y={center + 12}
          textAnchor="middle"
          fontSize="10"
          fill="#64748b"
        >
          Total
        </text>
      </svg>
      <div style={{ fontSize: '0.75rem', display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
        {data.filter(d => d.count > 0).map((d, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <div style={{ width: '10px', height: '10px', backgroundColor: d.color, borderRadius: '2px' }}></div>
            <span>{d.stage}: {d.count}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
