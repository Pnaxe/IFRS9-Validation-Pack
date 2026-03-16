import { Link, useLocation } from 'react-router-dom'
import { LayoutDashboard, BarChart3, FileText, TrendingUp, CheckCircle, Database } from 'lucide-react'
import './Sidebar.css'

const sidebarSections = [
  {
    title: 'Overview',
    items: [{ path: '/', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Data',
    items: [
      { path: '/data-management', label: 'Data Management', icon: Database },
      { path: '/data-quality', label: 'Data Quality', icon: CheckCircle },
    ],
  },
  {
    title: 'Reports',
    items: [
      { path: '/ecl-analysis', label: 'ECL Analysis Report', icon: BarChart3 },
      { path: '/stage-migration', label: 'Stage Migration Analysis', icon: TrendingUp },
      { path: '/gl-reconciliation', label: 'GL Reconciliation', icon: FileText },
    ],
  },
]

export default function Sidebar({ open, setOpen }) {
  const location = useLocation()

  const baseAsideClasses =
    'fixed left-0 top-0 h-screen w-[260px] bg-[var(--sidebar-bg)] border-r border-[rgba(148,163,184,0.18)] flex flex-col transition-transform duration-300 z-[1000]'
  const mobileTransform = open ? 'translate-x-0' : '-translate-x-full'

  return (
    <>
      {/* Backdrop for mobile */}
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-[999] lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`${baseAsideClasses} lg:translate-x-0 ${mobileTransform}`}>
        {/* Sidebar Header */}
        <div className="h-16 px-5 border-b border-[rgba(148,163,184,0.18)] flex items-center flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="logo-shield">
              <span className="logo-text">IFRS9</span>
            </div>
            <div className="flex flex-col">
              <span className="logo-title-main">Validation Pack</span>
              <span className="logo-title-sub">ECL Validation System</span>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-2 sidebar-nav">
          {sidebarSections.map((section) => (
            <div key={section.title} className="sidebar-section">
              <div className="sidebar-section-header">{section.title}</div>
              {section.items.map((item) => {
                const Icon = item.icon
                const isActive =
                  item.path === '/'
                    ? location.pathname === '/'
                    : location.pathname === item.path || location.pathname.startsWith(item.path + '/')
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => {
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
            </div>
          ))}
        </nav>
      </aside>
    </>
  )
}
