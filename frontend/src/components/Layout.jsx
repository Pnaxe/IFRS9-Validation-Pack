import { useState } from 'react'
import Sidebar from './Sidebar'
import TopNavBar from './TopNavBar'
import './Layout.css'

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="dashboard-container">
      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />
      <main className="main-content">
        <TopNavBar onMenuClick={() => setSidebarOpen(true)} />
        <div className="main-content-scrollable">
          {children}
        </div>
      </main>
    </div>
  )
}
