/**
 * Safely formats a number to a fixed decimal places
 * @param {number|string|null|undefined} value - The value to format
 * @param {number} decimals - Number of decimal places (default: 2)
 * @param {string} fallback - Fallback value if value is invalid (default: '-')
 * @returns {string} Formatted number string or fallback
 */
export function formatNumber(value, decimals = 2, fallback = '-') {
  if (value == null) return fallback
  const num = typeof value === 'string' ? parseFloat(value) : value
  if (typeof num !== 'number' || isNaN(num)) return fallback
  return num.toFixed(decimals)
}

/**
 * Safely formats a percentage
 * @param {number|string|null|undefined} value - The value to format as percentage
 * @param {number} decimals - Number of decimal places (default: 2)
 * @param {string} fallback - Fallback value if value is invalid (default: '-')
 * @returns {string} Formatted percentage string or fallback
 */
export function formatPercent(value, decimals = 2, fallback = '-') {
  const formatted = formatNumber(value, decimals, fallback)
  return formatted === fallback ? fallback : `${formatted}%`
}
