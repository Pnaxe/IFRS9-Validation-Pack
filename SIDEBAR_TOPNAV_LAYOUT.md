# Sidebar & Top Nav Bar Layout – Reusable Guide

Use this guide to apply the same layout structure to another project. Includes structure, CSS, responsiveness, and key measurements.

---

## 1. Layout Structure

```
┌─────────────────────────────────────────────────────────────┐
│                    Top Nav Bar (Fixed, 60px)                  │
├──────────┬──────────────────────────────────────────────────┤
│          │                                                   │
│ Sidebar  │         Main Content (Scrollable)                  │
│ 250px    │         padding: 80px 20px 20px 20px               │
│ (Fixed)  │         (80px = 60px nav + 20px spacing)          │
│          │                                                   │
└──────────┴──────────────────────────────────────────────────┘
```

### Component Hierarchy

```
Layout (dashboard-container)
├── Sidebar (fixed, left)
│   ├── sidebar-header (logo + title)
│   └── sidebar-nav (nav items)
└── main-content
    ├── TopNavBar (fixed, top)
    └── main-content-scrollable (children go here)
```

---

## 2. CSS Variables (Required)

Add to `:root` in your global CSS or first-loaded stylesheet:

```css
:root {
  --sidebar-bg: #1e3a5f;        /* Dark blue sidebar background */
  --sidebar-hover: #2a4a6f;    /* Sidebar item hover */
  --sidebar-active: #2563eb;   /* Active nav item (blue) */
  --main-bg: #e5e7eb;         /* Main background (light gray) */
  --card-bg: #ffffff;         /* Card/white backgrounds */
  --text-primary: #1e293b;    /* Primary text */
  --text-secondary: #64748b;  /* Secondary text */
  --text-light: #94a3b8;      /* Light text */
  --border-color: #e2e8f0;   /* Borders */
  --primary-blue: #2563eb;   /* Primary blue accent */
}
```

---

## 3. Responsiveness Breakpoint

**Single breakpoint: `1024px`** (use `max-width: 1023px` for mobile/tablet)

| Viewport | Sidebar | Top Nav | Main Content |
|----------|---------|---------|--------------|
| **Desktop (≥1024px)** | Fixed left, always visible, 250px | Left: 250px, width: calc(100% - 250px) | margin-left: 250px |
| **Mobile/Tablet (<1024px)** | Hidden, overlay when opened | Full width (left: 0, width: 100%) | margin-left: 0 |

---

## 4. Sidebar

### Dimensions
- **Width:** 250px
- **Height:** 100vh
- **Position:** fixed, left: 0, top: 0
- **Z-index:** 1000

### Header
- **Height:** 60px
- **Background:** white (--card-bg)
- **Border-bottom:** 1px solid --border-color
- **Logo:** gradient shield (orange → blue), 36×36px
- **Title:** main + sub text

### Nav Items
- **Padding:** 8px 20px
- **Margin:** 4px 12px
- **Border-radius:** 8px
- **Default:** color rgba(255,255,255,0.8)
- **Hover:** background --sidebar-hover, translateX(4px)
- **Active:** background --sidebar-active, box-shadow

### Mobile Behavior
- **Transform:** translateX(-100%) when closed
- **Transform:** translateX(0) when open
- **Backdrop:** dark overlay (rgba(0,0,0,0.5)), z-index 999, click to close
- **Transition:** 0.3s ease

---

## 5. Top Nav Bar

### Dimensions
- **Height:** 60px
- **Position:** fixed, top: 0
- **Z-index:** 100
- **Desktop:** left: 250px, width: calc(100% - 250px)
- **Mobile:** left: 0, width: 100%

### Content
- **Left:** Mobile menu button (hidden on desktop), Logo shield (visible only on mobile)
- **Right:** Notifications, User avatar dropdown
- **Background:** white
- **Border-bottom:** 1px solid --border-color
- **Box-shadow:** 0 4px 6px -1px rgba(0,0,0,0.15)

### Mobile Menu Button
- **Display:** none on desktop, flex on mobile (<1024px)
- **Icon:** 24×24px

### User Avatar
- **Size:** 40×40px
- **Border-radius:** 50%
- **Background:** --sidebar-bg
- **Hover:** scale(1.05), background #1e40af

### Dropdown Menu
- **Position:** absolute, top: calc(100% + 8px), right: 0
- **Min-width:** 240px
- **Z-index:** 1000
- **Border-radius:** 8px
- **Box-shadow:** 0 10px 25px rgba(0,0,0,0.15)

---

## 6. Main Content Area

### Layout Container
- **Margin-left:** 250px (desktop), 0 (mobile)
- **Height:** 100vh
- **Display:** flex, flex-direction: column
- **Transition:** margin-left 0.3s ease

### Scrollable Content (where children render)
- **Flex:** 1
- **Overflow-y:** auto
- **Padding:** 80px 20px 20px 20px
  - 80px top = 60px nav bar + 20px spacing
  - 20px sides and bottom

---

## 7. Key Measurements Summary

| Element | Value |
|---------|-------|
| Sidebar width | 250px |
| Sidebar header height | 60px |
| Top nav height | 60px |
| Main content top padding | 80px |
| Main content side/bottom padding | 20px |
| Breakpoint (mobile) | 1023px (max-width) |
| Sidebar z-index | 1000 |
| Top nav z-index | 100 |
| Backdrop z-index | 999 |

---

## 8. Implementation Checklist

1. **Create components:**
   - `Layout.jsx` – wraps Sidebar + TopNavBar + children
   - `Sidebar.jsx` – receives `open` and `setOpen` props
   - `TopNavBar.jsx` – receives `onMenuClick` prop

2. **State in Layout:**
   - `sidebarOpen` (boolean) – controls mobile sidebar visibility
   - `setSidebarOpen(true)` passed to TopNavBar's menu button
   - `sidebarOpen` and `setSidebarOpen` passed to Sidebar

3. **Sidebar mobile close:**
   - On nav item click: if `window.innerWidth < 1024`, call `setOpen(false)`
   - Backdrop click: call `setOpen(false)`

4. **CSS files:**
   - `Layout.css` – dashboard-container, main-content, main-content-scrollable
   - `Sidebar.css` – sidebar, backdrop, nav items, scrollbar
   - `TopNavBar.css` – top nav, dropdown, avatar, mobile menu

5. **Font:** Use `'Nunito', sans-serif` for consistency.

---

## 9. Minimal React Example

```jsx
// Layout.jsx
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
        <div className="main-content-scrollable">{children}</div>
      </main>
    </div>
  )
}
```

---

## 10. File Reference

| File | Purpose |
|------|---------|
| `Layout.jsx` | Container, sidebar state |
| `Layout.css` | dashboard-container, main-content, scrollable area |
| `Sidebar.jsx` | Nav links, logo |
| `Sidebar.css` | Sidebar styling, backdrop, responsiveness |
| `TopNavBar.jsx` | Menu button, logo (mobile), avatar, dropdown |
| `TopNavBar.css` | Top nav, dropdown, mobile menu visibility |

---

## 11. Customization Tips

- **Sidebar width:** Change `250px` in Sidebar.css, TopNavBar.css (left), Layout.css (margin-left)
- **Breakpoint:** Change `1023px` to adjust when mobile layout kicks in
- **Colors:** Update CSS variables in `:root`
- **Logo:** Replace logo-shield and logo-title content
- **Nav items:** Pass array of `{ path, label, icon }` to Sidebar
