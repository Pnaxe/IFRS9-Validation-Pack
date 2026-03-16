import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import DataManagement from './pages/DataManagement'
import UploadData from './pages/UploadData'
import ECLMovementBridge from './pages/ECLMovementBridge'
import ECLMovementResults from './pages/ECLMovementResults'
import StageMigration from './pages/StageMigration'
import StageMigrationResults from './pages/StageMigrationResults'
import DataQuality from './pages/DataQuality'
import DataQualityResults from './pages/DataQualityResults'
import ParameterValidation from './pages/ParameterValidation'
import ParameterValidationResults from './pages/ParameterValidationResults'
import PortfolioAnalytics from './pages/PortfolioAnalytics'
import PortfolioAnalyticsResults from './pages/PortfolioAnalyticsResults'
import GLReconciliation from './pages/GLReconciliation'
import GLReconciliationResults from './pages/GLReconciliationResults'
import OverlayGovernance from './pages/OverlayGovernance'
import OverlayGovernanceResults from './pages/OverlayGovernanceResults'
import ECLAnalysis from './pages/ECLAnalysis'
import ECLAIReport from './pages/ECLAIReport'
import CurrencyExposureReport from './pages/CurrencyExposureReport'
import EADVSEOPVarianceReport from './pages/EADVSEOPVarianceReport'

function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/data-management" element={<DataManagement />} />
          <Route path="/data-management/upload" element={<UploadData />} />
          <Route path="/ecl-movement" element={<ECLMovementBridge />} />
          <Route path="/ecl-movement/results" element={<ECLMovementResults />} />
          <Route path="/stage-migration" element={<StageMigration />} />
          <Route path="/stage-migration/results" element={<StageMigrationResults />} />
          <Route path="/data-quality" element={<DataQuality />} />
          <Route path="/data-quality/results" element={<DataQualityResults />} />
          <Route path="/parameter-validation" element={<ParameterValidation />} />
          <Route path="/parameter-validation/results" element={<ParameterValidationResults />} />
          <Route path="/portfolio-analytics" element={<PortfolioAnalytics />} />
          <Route path="/portfolio-analytics/results" element={<PortfolioAnalyticsResults />} />
          <Route path="/gl-reconciliation" element={<GLReconciliation />} />
          <Route path="/gl-reconciliation/results" element={<GLReconciliationResults />} />
          <Route path="/overlay-governance" element={<OverlayGovernance />} />
          <Route path="/overlay-governance/results" element={<OverlayGovernanceResults />} />
          <Route path="/ecl-analysis" element={<ECLAnalysis />} />
          <Route path="/ecl-analysis/ai-report" element={<ECLAIReport />} />
          <Route path="/currency-exposure" element={<CurrencyExposureReport />} />
          <Route path="/ead-vs-eop-variance" element={<EADVSEOPVarianceReport />} />
        </Routes>
      </Layout>
    </Router>
  )
}

export default App
