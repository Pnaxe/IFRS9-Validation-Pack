import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// ECL Movement Bridge
export const getECLMovementBridge = async (params) => {
  const response = await api.get('/ecl-movement/bridge', { params })
  return response.data
}

export const getMovementComponents = async (params) => {
  const response = await api.get('/ecl-movement/components', { params })
  return response.data
}

// ECL Analysis
export const getECLAnalysisReport = async (params) => {
  const response = await api.get('/ecl-analysis/report', { params })
  return response.data
}

export const getECLAIAnalysis = async (params) => {
  const response = await api.get('/ecl-analysis/ai-analysis', { params })
  return response.data
}

export const getECLDimRuns = async (params = {}) => {
  const response = await api.get('/ecl-analysis/dim-runs', { params })
  return response.data
}

// Stage Migration
export const getStageMigrationSummary = async (params) => {
  const response = await api.get('/stage-migration/summary', { params })
  return response.data
}

export const getMigrationByPortfolio = async (params) => {
  const response = await api.get('/stage-migration/by-portfolio', { params })
  return response.data
}

export const getRedFlagExceptions = async (params) => {
  const response = await api.get('/stage-migration/red-flags', { params })
  return response.data
}

// Data Quality
export const getDataQualityScorecard = async (params) => {
  const response = await api.get('/data-quality/scorecard', { params })
  return response.data
}

export const getDataQualityChecks = async (params) => {
  const response = await api.get('/data-quality/checks', { params })
  return response.data
}

export const runDataQualitySourceRules = async (params) => {
  const response = await api.get('/data-quality/source-rules', { params })
  return response.data
}

export const getDataQualitySourceDates = async (params = {}) => {
  const response = await api.get('/data-quality/source-dates', { params })
  return response.data
}

export const getDataQualitySourceRulesReport = async (params) => {
  const response = await api.get('/data-quality/source-rules-report', { params })
  return response.data
}

// Parameter Validation
export const getPDValidationSummary = async (params) => {
  const response = await api.get('/parameter-validation/pd-summary', { params })
  return response.data
}

export const getPDHeatmap = async (params) => {
  const response = await api.get('/parameter-validation/pd-heatmap', { params })
  return response.data
}

export const getLGDValidationSummary = async (params) => {
  const response = await api.get('/parameter-validation/lgd-summary', { params })
  return response.data
}

export const getEADValidationSummary = async (params) => {
  const response = await api.get('/parameter-validation/ead-summary', { params })
  return response.data
}

// Portfolio Analytics
export const getTopECLDrivers = async (params) => {
  const response = await api.get('/portfolio-analytics/top-ecl-drivers', { params })
  return response.data
}

export const getHighRiskSectors = async (params) => {
  const response = await api.get('/portfolio-analytics/high-risk-sectors', { params })
  return response.data
}

export const getWatchlistExposures = async (params) => {
  const response = await api.get('/portfolio-analytics/watchlist-exposures', { params })
  return response.data
}

export const getRestructuredBook = async (params) => {
  const response = await api.get('/portfolio-analytics/restructured-book', { params })
  return response.data
}

export const getConcentrationRisk = async (params) => {
  const response = await api.get('/portfolio-analytics/concentration-risk', { params })
  return response.data
}

export const getPortfolioAIAnalysis = async (params) => {
  const response = await api.get('/portfolio-analytics/ai-analysis', { params })
  return response.data
}

// GL Reconciliation
export const getECLReconciliation = async (params) => {
  const response = await api.get('/gl-reconciliation/ecl-reconciliation', { params })
  return response.data
}

export const getIISAlignment = async (params) => {
  const response = await api.get('/gl-reconciliation/iis-alignment', { params })
  return response.data
}

export const getWriteOffMovement = async (params) => {
  const response = await api.get('/gl-reconciliation/writeoff-movement', { params })
  return response.data
}

// Overlay Governance
export const getOverlaySummary = async (params) => {
  const response = await api.get('/overlay-governance/summary', { params })
  return response.data
}

export const getOverlayDetail = async (overlayId, params) => {
  const response = await api.get(`/overlay-governance/detail/${overlayId}`, { params })
  return response.data
}

export const getDirectionalConsistency = async (params) => {
  const response = await api.get('/overlay-governance/directional-consistency', { params })
  return response.data
}

// Validation Runs
export const getValidationRuns = async (params) => {
  const response = await api.get('/validation-runs/', { params })
  return response.data
}

export const getLatestRunContext = async () => {
  const response = await api.get('/validation-runs/context/latest')
  return response.data
}

export const checkSnapshotExists = async (params) => {
  const response = await api.get('/validation-runs/context/snapshot-exists', { params })
  return response.data
}

export const deleteValidationRun = async (runId) => {
  const response = await api.delete(`/validation-runs/${runId}`)
  return response.data
}

// Data Management
export const uploadDataFile = async (file, fileType) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('file_type', fileType)
  const response = await api.post('/data-management/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })
  return response.data
}

export const getDataFiles = async (params = {}) => {
  try {
    const response = await api.get('/data-management/files', { params })
    return response.data
  } catch (error) {
    if (error.response?.status === 404) {
      return []
    }
    throw error
  }
}

export const deleteDataFile = async (fileId) => {
  const response = await api.delete(`/data-management/files/${fileId}`)
  return response.data
}

export const processDataFile = async (fileId) => {
  const response = await api.post(`/data-management/files/${fileId}/process`)
  return response.data
}

export const getSourceStatus = async () => {
  const response = await api.get('/data-management/source-status')
  return response.data
}

export const downloadTemplate = async (fileType) => {
  const response = await api.get(`/data-management/template/${fileType}`, {
    responseType: 'blob'
  })
  // Create blob and download
  const blob = new Blob([response.data], { type: 'text/csv' })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${fileType}_template.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(url)
}

export default api
