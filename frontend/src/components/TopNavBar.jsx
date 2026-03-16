import { useMemo, useState, useRef, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Menu, User, LogOut, Settings } from 'lucide-react'
import './TopNavBar.css'

export default function TopNavBar({ onMenuClick }) {
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()

  const dmTab = useMemo(() => {
    if (!location.pathname.startsWith('/data-management')) return null
    const params = new URLSearchParams(location.search)
    const t = params.get('tab') || 'uploadHistory'
    return t === 'currentData' ? 'currentData' : 'uploadHistory'
  }, [location.pathname, location.search])

  const eclAnalysisTab = useMemo(() => {
    if (!location.pathname.startsWith('/ecl-analysis')) return null
    const params = new URLSearchParams(location.search)
    const t = params.get('tab') || 'analysis'
    return t === 'dimRuns' ? 'dimRuns' : 'analysis'
  }, [location.pathname, location.search])

  const setDmTab = (tab) => {
    const params = new URLSearchParams(location.search)
    params.set('tab', tab)
    navigate(`/data-management?${params.toString()}`)
  }

  const setEclAnalysisTab = (tab) => {
    const params = new URLSearchParams(location.search)
    params.set('tab', tab)
    navigate(`/ecl-analysis?${params.toString()}`)
  }

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  return (
    <header className="fixed top-0 left-0 md:left-[260px] right-0 h-16 bg-[var(--card-bg)] border-b border-[var(--border-color)] px-5 flex items-center justify-between z-40">
      <div className="flex items-center gap-4 min-w-0">
        {/* Mobile Menu Button */}
        <button
          className="flex md:hidden items-center justify-center p-2 text-[var(--text-primary)] hover:text-[var(--primary-blue)]"
          onClick={onMenuClick}
        >
          <Menu className="w-6 h-6" />
        </button>

        {/* Logo Shield (Mobile) */}
        <div className="flex md:hidden bg-gradient-to-br from-orange-500 to-blue-600 rounded-md px-2.5 py-1.5 items-center justify-center min-w-[36px] h-9">
          <span className="text-white font-bold text-xs tracking-wide">IFRS9</span>
        </div>

        {/* Contextual tabs (Data Management) */}
        {dmTab && (
          <div className="hidden md:flex items-end gap-6 ml-4 h-16">
            <button
              type="button"
              className={`h-16 pb-1 text-sm font-semibold border-b-2 ${
                dmTab === 'uploadHistory'
                  ? 'text-[var(--text-primary)] border-[var(--primary-blue)]'
                  : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
              }`}
              onClick={() => setDmTab('uploadHistory')}
            >
              Upload History
            </button>
            <button
              type="button"
              className={`h-16 pb-1 text-sm font-semibold border-b-2 ${
                dmTab === 'currentData'
                  ? 'text-[var(--text-primary)] border-[var(--primary-blue)]'
                  : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
              }`}
              onClick={() => setDmTab('currentData')}
            >
              Current Data
            </button>
          </div>
        )}

        {eclAnalysisTab && (
          <div className="hidden md:flex items-end gap-6 ml-4 h-16">
            <button
              type="button"
              className={`h-16 pb-1 text-sm font-semibold border-b-2 ${
                eclAnalysisTab === 'analysis'
                  ? 'text-[var(--text-primary)] border-[var(--primary-blue)]'
                  : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
              }`}
              onClick={() => setEclAnalysisTab('analysis')}
            >
              Run Analysis
            </button>
            <button
              type="button"
              className={`h-16 pb-1 text-sm font-semibold border-b-2 ${
                eclAnalysisTab === 'dimRuns'
                  ? 'text-[var(--text-primary)] border-[var(--primary-blue)]'
                  : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
              }`}
              onClick={() => setEclAnalysisTab('dimRuns')}
            >
              Dim Run ECLs
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-4">
        {/* User Avatar Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            className="w-10 h-10 rounded-full bg-[var(--sidebar-bg)] text-white flex items-center justify-center hover:bg-[#1e40af] transition-transform"
            onClick={() => setDropdownOpen(!dropdownOpen)}
          >
            <User className="w-5 h-5" />
          </button>

          {dropdownOpen && (
            <div className="dropdown-menu">
              <div className="dropdown-header">
                <div className="dropdown-avatar">
                  <User className="dropdown-avatar-icon" />
                </div>
                <div className="dropdown-user-info">
                  <div className="dropdown-user-name">System User</div>
                  <div className="dropdown-user-email">user@ifrs9.com</div>
                </div>
              </div>
              <div className="dropdown-divider" />
              <button className="dropdown-item">
                <User className="dropdown-item-icon" />
                <span>Profile</span>
              </button>
              <button className="dropdown-item">
                <Settings className="dropdown-item-icon" />
                <span>Settings</span>
              </button>
              <div className="dropdown-divider" />
              <button className="dropdown-item logout-item">
                <LogOut className="dropdown-item-icon" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
