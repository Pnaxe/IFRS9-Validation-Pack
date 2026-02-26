# System Layout Documentation

This document provides the complete layout structure, components, and color scheme for the IFRS9 Validation Pack system's sidebar and top navigation bar.

## Layout Structure

```
┌─────────────────────────────────────────────────────────┐
│                    Top Nav Bar (Fixed)                   │
├──────────┬──────────────────────────────────────────────┤
│          │                                              │
│ Sidebar  │         Main Content Area                    │
│ (Fixed)  │         (Scrollable)                         │
│          │                                              │
│          │                                              │
└──────────┴──────────────────────────────────────────────┘
```

## Color Scheme

### CSS Variables (Primary Colors)

```css
:root {
  --sidebar-bg: #1e3a5f;           /* Dark blue sidebar background */
  --sidebar-hover: #2a4a6f;         /* Sidebar item hover state */
  --sidebar-active: #2563eb;        /* Active sidebar item (blue) */
  --main-bg: #e5e7eb;              /* Main background (light gray) */
  --card-bg: #ffffff;               /* Card/container background (white) */
  --text-primary: #1e293b;          /* Primary text color (dark gray) */
  --text-secondary: #64748b;        /* Secondary text color (medium gray) */
  --text-light: #94a3b8;            /* Light text color */
  --border-color: #e2e8f0;          /* Border color (light gray) */
  --primary-blue: #2563eb;          /* Primary blue accent */
}
```

### Additional Colors

- **Logo Gradient**: `linear-gradient(135deg, #f97316 0%, #2563eb 100%)` (Orange to Blue)
- **Avatar Background**: `#1e3a5f` (matches sidebar)
- **Avatar Hover**: `#1e40af` (darker blue)
- **Notification Badge**: `#dc2626` (red)
- **Logout Button**: `#dc2626` (red)
- **Success**: `#16a34a` (green)
- **Warning**: `#d97706` (orange)
- **Danger**: `#dc2626` (red)

## Component Structure

### 1. Layout Component (`Layout.jsx`)

```jsx
<div className="dashboard-container">
  <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />
  <main className="main-content">
    <TopNavBar onMenuClick={() => setSidebarOpen(true)} />
    <div className="main-content-scrollable">
      {children}
    </div>
  </main>
</div>
```

### 2. Sidebar Component (`Sidebar.jsx`)

**Desktop Sidebar:**
- Fixed position, left: 0
- Width: 250px
- Height: 100vh
- Background: `#1e3a5f` (dark blue)
- Contains logo header and navigation items

**Mobile Sidebar:**
- Overlay sidebar with backdrop
- Slides in from left
- Same styling as desktop

**Navigation Items:**
- Dashboard
- ECL Movement Bridge
- Stage Migration
- Data Quality
- Parameter Validation
- Portfolio Analytics
- GL Reconciliation
- Overlay Governance

### 3. Top Nav Bar Component (`TopNavBar.jsx`)

**Structure:**
- Fixed position, top: 0
- Left offset: 250px (desktop), 0 (mobile)
- Height: 60px
- Background: White (`#ffffff`)
- Contains: Logo (mobile), menu toggle (mobile), user info, avatar dropdown

## CSS Styling Details

### Sidebar Styling

```css
.sidebar {
  position: fixed;
  left: 0;
  top: 0;
  width: 250px;
  height: 100vh;
  background-color: #1e3a5f;
  border-right: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 4px 0 24px 0 rgba(0, 0, 0, 0.1);
  z-index: 1000;
}

.sidebar-header {
  height: 60px;
  padding: 0 20px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
}

.nav-item {
  padding: 8px 20px;
  margin: 4px 12px;
  border-radius: 8px;
  color: rgba(255, 255, 255, 0.8);
  transition: all 0.3s;
}

.nav-item:hover {
  background-color: #2a4a6f;
  color: white;
  transform: translateX(4px);
}

.nav-item.active {
  background-color: #2563eb;
  color: white;
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.3);
}
```

### Top Nav Bar Styling

```css
.top-nav-bar {
  position: fixed;
  top: 0;
  left: 250px;  /* Desktop: offset by sidebar width */
  right: 0;
  width: calc(100% - 250px);
  height: 60px;
  background: #ffffff;
  padding: 0 20px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.15);
  z-index: 100;
  border-bottom: 1px solid #e2e8f0;
}

.top-nav-logo-shield {
  background: linear-gradient(135deg, #f97316 0%, #2563eb 100%);
  border-radius: 6px;
  padding: 6px;
}

.top-nav-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #1e3a5f;
  color: white;
}

.top-nav-avatar:hover {
  background: #1e40af;
  transform: scale(1.05);
}
```

### Layout Container Styling

```css
.dashboard-container {
  display: flex;
  min-height: 100vh;
  background: #e5e7eb;
}

.main-content {
  flex: 1;
  margin-left: 250px;  /* Desktop: offset by sidebar */
  padding: 0;
  background: #e5e7eb;
  height: 100vh;
  display: flex;
  flex-direction: column;
}

.main-content-scrollable {
  flex: 1;
  overflow-y: auto;
  padding: 80px 20px 20px 20px;  /* Top padding accounts for nav bar */
}
```

## Responsive Breakpoints

### Desktop (≥1024px)
- Sidebar: Always visible, fixed left
- Top Nav Bar: Left offset 250px
- Main Content: Left margin 250px

### Mobile/Tablet (<1024px)
- Sidebar: Hidden by default, overlay when opened
- Top Nav Bar: Full width, left: 0
- Main Content: No left margin
- Menu toggle button visible in top nav

## Component Files Reference

### Required Files:

1. **Components:**
   - `Sidebar.jsx` - Sidebar navigation component
   - `TopNavBar.jsx` - Top navigation bar component
   - `Layout.jsx` - Main layout wrapper component

2. **Stylesheets:**
   - `Sidebar.css` - Sidebar styling
   - `TopNavBar.css` - Top nav bar styling
   - `Layout.css` - Layout container styling
   - `index.css` - Global styles with CSS variables

## Implementation Checklist

To apply this layout to another system:

- [x] Copy `Sidebar.jsx` component
- [x] Copy `TopNavBar.jsx` component
- [x] Copy `Layout.jsx` component
- [x] Copy `Sidebar.css` stylesheet
- [x] Copy `TopNavBar.css` stylesheet
- [x] Copy `Layout.css` stylesheet
- [x] Ensure CSS variables are defined in root
- [x] Update navigation items in `Sidebar.jsx`
- [x] Update logo text/branding
- [x] Test responsive behavior
- [x] Adjust z-index values if needed
- [x] Update user authentication context integration (if needed)

## Key Features

1. **Fixed Sidebar**: Always visible on desktop, overlay on mobile
2. **Fixed Top Nav**: Stays at top, adjusts for sidebar width
3. **Responsive Design**: Mobile-friendly with hamburger menu
4. **Active State**: Visual indication of current page
5. **Smooth Transitions**: Hover effects and animations
6. **User Dropdown**: Avatar with dropdown menu
7. **Consistent Colors**: Uses CSS variables for easy theming
8. **Nunito Font**: Applied throughout the application

## Notes

- Sidebar width: 250px
- Top nav height: 60px
- Sidebar header height: 60px
- Main content top padding: 80px (60px nav + 20px spacing)
- Z-index: Sidebar (1000), Top Nav (100), Dropdown (1000)
- Font family: 'Nunito', sans-serif
- Base font size: 0.875rem (14px) for body, 0.75rem (12px) for small text
