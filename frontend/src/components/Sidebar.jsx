import { Link, useLocation } from 'react-router-dom'
import { LayoutDashboard, BarChart3, FileText, AlertCircle, TrendingUp, Shield, CheckCircle, Settings, Database } from 'lucide-react'
import './Sidebar.css'

const menuItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/data-management', label: 'Data Management', icon: Database },
  { path: '/ecl-movement', label: 'ECL Movement Bridge', icon: TrendingUp },
  { path: '/stage-migration', label: 'Stage Migration', icon: AlertCircle },
  { path: '/data-quality', label: 'Data Quality', icon: CheckCircle },
  { path: '/parameter-validation', label: 'Parameter Validation', icon: Settings },
  { path: '/portfolio-analytics', label: 'Portfolio Analytics', icon: BarChart3 },
  { path: '/gl-reconciliation', label: 'GL Reconciliation', icon: FileText },
  { path: '/overlay-governance', label: 'Overlay Governance', icon: Shield },
]

export default function Sidebar({ open, setOpen }) {
  const location = useLocation()

  return (
    <>
      {/* Backdrop for mobile */}
      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} />}
      
      {/* Sidebar */}
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        {/* Sidebar Header */}
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <div className="logo-shield">
              <span className="logo-text">IFRS9</span>
            </div>
            <div className="logo-title">
              <span className="logo-title-main">Validation Pack</span>
              <span className="logo-title-sub">ECL Validation System</span>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav">
          {menuItems.map((item) => {
            const Icon = item.icon
            const isActive = item.path === '/'
              ? location.pathname === '/'
              : (location.pathname === item.path || location.pathname.startsWith(item.path + '/'))
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  // Close sidebar on mobile when item is clicked
                  if (window.innerWidth < 1024) {
                    setOpen(false)
                  }
                }}
              >
                <Icon className="nav-icon" />
                <span className="nav-label">{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </aside>
    </>
  )
}
