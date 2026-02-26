import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'

/**
 * ECL Movement Waterfall: Opening ECL → movement deltas → Closing ECL.
 * Uses stacked bars (invisible start + visible value) so bars sit at cumulative positions.
 */
export function WaterfallChart({ data }) {
  if (!data || data.length === 0) {
    return <div className="text-center py-8" style={{ color: 'var(--text-secondary)' }}>No data available</div>
  }

  const openingLabel = 'Opening ECL'
  const closingLabel = 'Closing ECL'

  let cumulative = 0
  const chartData = []

  for (let i = 0; i < data.length; i++) {
    const row = data[i]
    const name = row.component

    if (name === openingLabel) {
      const value = row.current_period != null ? Number(row.current_period) : (row.prior_period != null ? Number(row.prior_period) : 0)
      chartData.push({
        name,
        start: 0,
        value,
        end: value,
        isOpening: true,
        isClosing: false
      })
      cumulative = value
    } else if (name === closingLabel) {
      const value = row.current_period != null ? Number(row.current_period) : cumulative
      chartData.push({
        name,
        start: 0,
        value,
        end: value,
        isOpening: false,
        isClosing: true
      })
    } else {
      const rawVariance = row.variance != null ? Number(row.variance) : null
      if (rawVariance !== null && !Number.isNaN(rawVariance)) {
        chartData.push({
          name,
          start: cumulative,
          value: rawVariance,
          end: cumulative + rawVariance,
          isOpening: false,
          isClosing: false
        })
        cumulative += rawVariance
      }
    }
  }

  if (chartData.length === 0) {
    return <div className="text-center py-8" style={{ color: 'var(--text-secondary)' }}>No numeric bridge data for waterfall</div>
  }

  const formatAmount = (v) =>
    v != null && !Number.isNaN(v)
      ? v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
      : ''

  return (
    <ResponsiveContainer width="100%" height={400}>
      <BarChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 80 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
        <XAxis
          dataKey="name"
          angle={-45}
          textAnchor="end"
          height={80}
          tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
        />
        <YAxis
          tickFormatter={(v) => formatAmount(v)}
          tick={{ fill: 'var(--text-secondary)' }}
          width={90}
        />
        <Tooltip
          formatter={(value, name, props) => {
            const { payload } = props
            if (payload.isOpening || payload.isClosing) {
              return [formatAmount(payload.value), name]
            }
            const sign = payload.value >= 0 ? '+' : ''
            return [`${sign}${formatAmount(payload.value)}`, name]
          }}
          contentStyle={{
            background: 'var(--card-bg)',
            border: '1px solid var(--border-color)',
            borderRadius: 8
          }}
          labelStyle={{ color: 'var(--text-primary)' }}
        />
        <Bar dataKey="start" stackId="waterfall" fill="transparent" radius={0} />
        <Bar dataKey="value" stackId="waterfall" radius={2} name="">
          {chartData.map((entry, index) => {
            if (entry.isOpening) {
              return <Cell key={index} fill="var(--primary-blue)" />
            }
            if (entry.isClosing) {
              return <Cell key={index} fill="#1e40af" />
            }
            return (
              <Cell
                key={index}
                fill={entry.value >= 0 ? '#059669' : '#dc2626'}
              />
            )
          })}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
