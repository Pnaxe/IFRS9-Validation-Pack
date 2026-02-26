import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Upload, File, XCircle, ArrowLeft, Download, FileText, Info } from 'lucide-react'

/** Classic upload icon: horizontal base/tray with upward arrow and indicator dot */
function UploadTrayIcon({ size = 20, className }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden
    >
      {/* Rounded horizontal base */}
      <rect x="4" y="14" width="16" height="6" rx="2" />
      {/* Upward arrow (shaft + head) */}
      <path d="M11 20h2V9h2l-3-5-3 5h2v11z" />
      {/* Small dot on right side of base */}
      <circle cx="18" cy="17" r="1.5" />
    </svg>
  )
}
import { uploadDataFile, downloadTemplate } from '../api/api'
import './DataManagement.css'
import './UploadData.css'

const DATA_TYPES = [
  { value: 'ecl_data', label: 'ECL Data' },
  { value: 'outcome_events', label: 'Outcome Events' },
  { value: 'stage_migration', label: 'Stage Migration' },
  { value: 'data_quality', label: 'Data Quality' },
  { value: 'parameters', label: 'Parameters' },
  { value: 'portfolio', label: 'Portfolio' },
  { value: 'gl_data', label: 'GL Data' },
  { value: 'overlay', label: 'Overlay' }
]

const RULES_BY_TYPE = {
  ecl_data: {
    title: 'ECL Data',
    columns: [
      { name: 'account_number', description: 'Account identifier', required: true, example: 'ACC001' },
      { name: 'portfolio', description: 'Portfolio name', required: true, example: 'Retail' },
      { name: 'stage', description: 'IFRS9 stage (1, 2, or 3)', required: true, example: '2' },
      { name: 'ecl_amount', description: 'Expected credit loss', required: true, example: '12500.00' },
      { name: 'ead', description: 'Exposure at default', required: true, example: '100000.00' },
      { name: 'pd', description: 'Probability of default', required: false, example: '0.025' },
      { name: 'lgd', description: 'Loss given default', required: false, example: '0.45' }
    ],
    validValues: null,
    dateFormat: 'N/A',
    tips: ['Stage must be 1, 2, or 3.', 'Numeric values must not contain commas or currency symbols.']
  },
  outcome_events: {
    title: 'Outcome Events',
    columns: [
      { name: 'account_number', description: 'Account identifier', required: true, example: 'ACC001' },
      { name: 'event_type', description: 'Type of credit event', required: true, example: 'DEFAULT' },
      { name: 'event_date', description: 'Date of the event', required: true, example: '2025-03-15' },
      { name: 'amount', description: 'Loss or recovery amount', required: false, example: '12500.00' },
      { name: 'description', description: 'Additional notes', required: false, example: 'Default after 90 DPD' }
    ],
    validValues: ['DEFAULT', 'WRITEOFF', 'RECOVERY', 'CURE', 'CLOSE'],
    dateFormat: 'YYYY-MM-DD',
    tips: ['Event type must match one of the valid values exactly.', 'Use ISO date format for event_date.']
  },
  stage_migration: {
    title: 'Stage Migration',
    columns: [
      { name: 'account_number', description: 'Account identifier', required: true, example: 'ACC001' },
      { name: 'prior_stage', description: 'Previous stage', required: true, example: '1' },
      { name: 'current_stage', description: 'Current stage', required: true, example: '2' },
      { name: 'migration_date', description: 'Date of migration', required: true, example: '2025-03-15' },
      { name: 'reason', description: 'Migration reason', required: false, example: 'SICR' }
    ],
    validValues: null,
    dateFormat: 'YYYY-MM-DD',
    tips: ['Stages must be 1, 2, or 3.', 'prior_stage and current_stage must differ for a migration.']
  },
  data_quality: {
    title: 'Data Quality',
    columns: [
      { name: 'portfolio', description: 'Portfolio name', required: true, example: 'Retail' },
      { name: 'check_type', description: 'Type of check', required: true, example: 'Completeness' },
      { name: 'status', description: 'Pass / Warning / Fail', required: true, example: 'Pass' },
      { name: 'issues', description: 'Issue count', required: false, example: '0' }
    ],
    validValues: null,
    dateFormat: 'N/A',
    tips: ['Status must be Pass, Warning, or Fail.', 'Use numeric values for issues count.']
  },
  parameters: {
    title: 'Parameters (PD / LGD / EAD)',
    columns: [
      { name: 'portfolio', description: 'Portfolio name', required: true, example: 'Retail' },
      { name: 'parameter_type', description: 'PD, LGD, or EAD', required: true, example: 'PD' },
      { name: 'value', description: 'Parameter value', required: true, example: '0.025' },
      { name: 'effective_date', description: 'Effective date', required: true, example: '2025-03-01' }
    ],
    validValues: ['PD', 'LGD', 'EAD'],
    dateFormat: 'YYYY-MM-DD',
    tips: ['parameter_type must be PD, LGD, or EAD.', 'Values are decimals (e.g. 0.025 for 2.5%).']
  },
  portfolio: {
    title: 'Portfolio Data',
    columns: [
      { name: 'portfolio', description: 'Portfolio name', required: true, example: 'Retail' },
      { name: 'sector', description: 'Business sector', required: false, example: 'Consumer' },
      { name: 'exposure', description: 'Total exposure', required: true, example: '1000000' },
      { name: 'ecl', description: 'Expected credit loss', required: true, example: '50000' }
    ],
    validValues: null,
    dateFormat: 'N/A',
    tips: ['Numeric columns must not contain currency symbols.', 'Use consistent portfolio names.']
  },
  gl_data: {
    title: 'GL Reconciliation Data',
    columns: [
      { name: 'portfolio', description: 'Portfolio name', required: true, example: 'Retail' },
      { name: 'gl_balance', description: 'GL balance', required: true, example: '50000' },
      { name: 'model_ecl', description: 'Model ECL', required: true, example: '50000' },
      { name: 'variance', description: 'Variance amount', required: false, example: '0' }
    ],
    validValues: null,
    dateFormat: 'N/A',
    tips: ['Amounts should be in the same currency and unit.', 'Variance = GL balance − Model ECL.']
  },
  overlay: {
    title: 'Overlay Data',
    columns: [
      { name: 'overlay_id', description: 'Overlay identifier', required: true, example: 'OV001' },
      { name: 'overlay_name', description: 'Name', required: true, example: 'Management Overlay 1' },
      { name: 'portfolio', description: 'Portfolio affected', required: true, example: 'Retail' },
      { name: 'ecl_impact', description: 'ECL impact amount', required: true, example: '5000' },
      { name: 'direction', description: 'Increase or Decrease', required: true, example: 'Increase' }
    ],
    validValues: ['Increase', 'Decrease'],
    dateFormat: 'N/A',
    tips: ['Direction must be Increase or Decrease.', 'ecl_impact should be a positive number.']
  }
}

export default function UploadData() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [uploadType, setUploadType] = useState('outcome_events')
  const [uploadFile, setUploadFile] = useState(null)
  const [dragActive, setDragActive] = useState(false)
  const [formError, setFormError] = useState(null)
  const [toast, setToast] = useState({ message: null, type: 'success', visible: false })

  const uploadMutation = useMutation({
    mutationFn: ({ file, type }) => uploadDataFile(file, type),
    onSuccess: () => {
      queryClient.invalidateQueries(['data-files'])
      setUploadFile(null)
      showToast('File uploaded successfully!', 'success')
      navigate('/data-management')
    },
    onError: (err) => {
      showToast(`Upload failed: ${err.message}`, 'error')
    }
  })

  const showToast = (message, type = 'success', duration = 3000) => {
    setToast({ message, type, visible: true })
    if (duration > 0) {
      setTimeout(() => {
        setToast((prev) => ({ ...prev, visible: false }))
        setTimeout(() => setToast({ message: null, type: 'success', visible: false }), 300)
      }, duration)
    }
  }

  const handleDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(e.type === 'dragenter' || e.type === 'dragover')
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files?.[0]) setUploadFile(e.dataTransfer.files[0])
  }

  const handleFileChange = (e) => {
    if (e.target.files?.[0]) setUploadFile(e.target.files[0])
  }

  const handleUploadSubmit = (e) => {
    e.preventDefault()
    setFormError(null)
    if (!uploadFile) {
      setFormError('Please select a CSV file to upload.')
      return
    }
    uploadMutation.mutate({ file: uploadFile, type: uploadType })
  }

  const handleDownloadTemplate = (type) => {
    try {
      downloadTemplate(type)
      showToast(`Template for ${DATA_TYPES.find(t => t.value === type)?.label || type} downloaded.`, 'success')
    } catch (err) {
      showToast('Download failed. Template may not be available.', 'error')
    }
  }

  const formatSize = (bytes) => {
    if (bytes == null) return '-'
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`
  }

  const getToastBg = (type) => {
    switch (type) {
      case 'success': return '#10b981'
      case 'error': return '#ef4444'
      default: return '#10b981'
    }
  }

  const rules = RULES_BY_TYPE[uploadType] || RULES_BY_TYPE.ecl_data

  const sampleCsvLines = [
    rules.columns.map(c => c.name).join(','),
    rules.columns.map(c => c.example).join(',')
  ]
  const sampleCsv = sampleCsvLines.join('\n')

  return (
    <div className="upload-page reports-container">
      {toast.visible && toast.message && (
        <div className={`notification-popup ${toast.type === 'error' ? 'notification-error' : 'notification-success'}`}>
          <div style={{ background: getToastBg(toast.type), color: 'white', padding: '12px 16px', borderRadius: '6px' }}>
            {toast.message}
          </div>
        </div>
      )}

      <div className="report-header">
        <div className="report-header-content">
          <h2 className="report-title">Upload Credit Outcome Events</h2>
          <p className="report-subtitle">
            Import defaults, write-offs, and other credit events from CSV
          </p>
        </div>
        <div className="report-header-right">
          <Link to="/data-management" className="btn-checklist">
            <ArrowLeft size={16} />
            Back to Input Data
          </Link>
        </div>
      </div>

      <div className="upload-events-grid">
        <div className="upload-left-column">
          {/* Card 1: Upload CSV File (blue header) */}
          <div className="info-card">
            <div className="info-card-header info-card-header-blue">
              <div className="info-card-header-icon">
                <Upload size={16} />
              </div>
              <h4>Upload CSV File</h4>
            </div>
            <div className="info-card-body">
              {formError && (
                <div className="upload-form-error" style={{ marginBottom: '12px', color: '#dc2626', fontSize: '0.75rem' }}>{formError}</div>
              )}
              <form onSubmit={handleUploadSubmit}>
                <div className="upload-form-data-type">
                  <label className="form-label">Data type</label>
                  <select
                    className="form-control"
                    value={uploadType}
                    onChange={(e) => setUploadType(e.target.value)}
                    required
                    style={{ marginBottom: '12px', height: '36px' }}
                  >
                    {DATA_TYPES.map(({ value, label }) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
                <label className="form-label">Select CSV File</label>
                <div
                  className={`upload-dropzone ${dragActive ? 'drag-active' : ''}`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                >
                  <input
                    type="file"
                    id="file-upload-page"
                    accept=".csv"
                    onChange={handleFileChange}
                    className="file-input"
                  />
                  <label htmlFor="file-upload-page" className="upload-label-area">
                    <Upload className="upload-icon" />
                    <div className="upload-text">
                      <span className="upload-text-main">
                        {uploadFile ? uploadFile.name : 'Drag and drop CSV here, or click to select'}
                      </span>
                      <span className="upload-text-sub">Only .csv files are supported</span>
                    </div>
                  </label>
                </div>
                <p className="upload-helper-text">File must be in CSV format.</p>
                {uploadFile && (
                  <div className="file-preview">
                    <File className="file-preview-icon" />
                    <div className="file-preview-info">
                      <div className="file-preview-name">{uploadFile.name}</div>
                      <div className="file-preview-size">{formatSize(uploadFile.size)}</div>
                    </div>
                    <button type="button" onClick={() => setUploadFile(null)} className="file-preview-remove">
                      <XCircle />
                    </button>
                  </div>
                )}
                <button
                  type="submit"
                  className="btn-checklist btn-checklist-primary"
                  disabled={!uploadFile || uploadMutation.isLoading}
                >
                  {uploadMutation.isLoading ? (
                    <>Uploading...</>
                  ) : (
                    <>
                      <UploadTrayIcon size={18} />
                      Upload and Process
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* Card 2: CSV File Format (purple header) */}
          <div className="info-card">
            <div className="info-card-header info-card-header-purple">
              <div className="info-card-header-icon">
                <FileText size={16} />
              </div>
              <h4>CSV File Format</h4>
            </div>
            <div className="info-card-body">
              <div className="format-section">
                <h5 className="format-section-title">Required Columns:</h5>
                <table className="ecl-table">
                  <thead>
                    <tr>
                      <th>COLUMN NAME</th>
                      <th>DESCRIPTION</th>
                      <th>EXAMPLE</th>
                      <th>REQUIRED</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.columns.map((col, i) => (
                      <tr key={i}>
                        <td><span className="column-name">{col.name}</span></td>
                        <td>{col.description}</td>
                        <td>{col.example}</td>
                        <td>
                          <span className={`status-badge ${col.required ? 'status-badge-required' : 'status-badge-optional'}`}>
                            {col.required ? 'Yes' : 'Optional'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rules.validValues && rules.validValues.length > 0 && (
                <div className="format-section">
                  <h5 className="format-section-title">Valid Event Types:</h5>
                  <ul className="format-list">
                    {rules.validValues.map((v, i) => (
                      <li key={i}><span className="code-block">{v}</span></li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="format-section">
                <h5 className="format-section-title">Date Formats:</h5>
                <p style={{ fontSize: '0.8rem', margin: 0 }}>{rules.dateFormat}</p>
              </div>
              <div className="format-section">
                <h5 className="format-section-title">Sample CSV:</h5>
                <div className="sample-csv">
                  <code>{sampleCsv}</code>
                </div>
              </div>
              <div className="info-box">
                <strong>Note:</strong> Duplicate rows (same account/keys) may be updated. Ensure dates and amounts are correct before uploading.
              </div>
            </div>
          </div>
        </div>

        <div className="upload-right-column">
          {/* Card 3: Quick Tips (green header) */}
          <div className="info-card">
            <div className="info-card-header info-card-header-green">
              <div className="info-card-header-icon">
                <Info size={16} />
              </div>
              <h4>Quick Tips</h4>
            </div>
            <div className="info-card-body">
              <div className="tips-section">
                <h5 className="tips-section-title">Data requirements</h5>
                <ul className="tips-list">
                  <li>Account identifiers must match existing ECL or portfolio data where applicable.</li>
                  <li>Dates must use the format shown in the format guide.</li>
                  <li>Event types and codes must match the valid values exactly.</li>
                </ul>
              </div>
              <div className="tips-section">
                <h5 className="tips-section-title">Best practices</h5>
                <ul className="tips-list">
                  {rules.tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
              <div className="tips-section">
                <h5 className="tips-section-title">After upload</h5>
                <ul className="tips-list">
                  <li>Check the Data Management table for the new file and its status.</li>
                  <li>Run validation or processing if your workflow requires it.</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Card 4: Download Template (blue header) - all data types with colored buttons */}
          <div className="info-card">
            <div className="info-card-header info-card-header-blue">
              <div className="info-card-header-icon">
                <Download size={16} />
              </div>
              <h4>Download Template</h4>
            </div>
            <div className="info-card-body">
              <p className="upload-download-intro">Download a CSV template for each data type:</p>
              <ul className="upload-template-list">
                {DATA_TYPES.map(({ value, label }, index) => (
                  <li key={value} className="upload-template-item">
                    <span className="upload-template-label">{label}</span>
                    <button
                      type="button"
                      className={`btn-checklist upload-template-btn upload-template-btn-${(index % 8) + 1}`}
                      onClick={() => handleDownloadTemplate(value)}
                    >
                      <Download size={14} />
                      Download
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
