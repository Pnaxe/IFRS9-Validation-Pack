import { useState, useRef, useEffect } from 'react'
import { Menu, User, LogOut, Settings } from 'lucide-react'
import './TopNavBar.css'

export default function TopNavBar({ onMenuClick }) {
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef(null)

  // Close dropdown when clicking outside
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
    <header className="top-nav-bar">
      <div className="top-nav-left">
        {/* Mobile Menu Button */}
        <button className="mobile-menu-btn" onClick={onMenuClick}>
          <Menu className="menu-icon" />
        </button>

        {/* Logo Shield (Mobile) */}
        <div className="top-nav-logo-shield">
          <span className="top-nav-logo-text">IFRS9</span>
        </div>
      </div>

      <div className="top-nav-right">
        {/* User Avatar Dropdown */}
        <div className="user-dropdown" ref={dropdownRef}>
          <button
            className="top-nav-avatar"
            onClick={() => setDropdownOpen(!dropdownOpen)}
          >
            <User className="avatar-icon" />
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
