# IFRS9 Validation Pack - Complete Layout Documentation

This document provides a comprehensive overview of the system architecture and structure.

---

## 📋 Table of Contents

1. [Technology Stack](#technology-stack)
2. [Project Structure](#project-structure)
3. [Backend Architecture (FastAPI)](#backend-architecture-fastapi)
4. [Frontend Architecture (React)](#frontend-architecture-react)
5. [Database Models](#database-models)
6. [API Structure](#api-structure)
7. [Key Features](#key-features)
8. [Configuration Files](#configuration-files)
9. [Dependencies](#dependencies)
10. [Deployment Structure](#deployment-structure)

---

## Technology Stack

### Backend
- **Framework**: FastAPI 0.104.0+
- **Database ORM**: SQLAlchemy 2.0.0+
- **Database**: MySQL/PostgreSQL (configurable)
- **CORS**: FastAPI CORS middleware
- **Validation**: Pydantic 2.5.0+
- **PDF Generation**: ReportLab 4.0.0+ (for monthly packs)

### Frontend
- **Framework**: React 18.2.0
- **Build Tool**: Vite 5.0.8
- **Routing**: React Router DOM 6.20.0
- **HTTP Client**: Axios 1.6.2
- **State Management**: TanStack Query (React Query)
- **Styling**: Tailwind CSS 3.3.6
- **Charts**: Recharts 2.10.3
- **Font**: Nunito (Google Fonts)
- **Development Server**: Vite Dev Server (port 5173)

### Development Tools
- **Linting**: ESLint 8.55.0
- **TypeScript Types**: @types/react, @types/react-dom

---

## Project Structure

```
IFRS9-validation-pack/
│
├── backend/                          # FastAPI backend application
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                  # FastAPI application entry point
│   │   ├── config.py                # Configuration settings
│   │   ├── database.py              # Database connection & session
│   │   │
│   │   ├── models/                  # SQLAlchemy database models
│   │   │   ├── __init__.py
│   │   │   └── validation_models.py
│   │   │
│   │   ├── schemas/                 # Pydantic schemas (request/response)
│   │   │   ├── __init__.py
│   │   │   ├── ecl_movement.py
│   │   │   ├── stage_migration.py
│   │   │   ├── data_quality.py
│   │   │   ├── parameter_validation.py
│   │   │   ├── portfolio_analytics.py
│   │   │   ├── gl_reconciliation.py
│   │   │   ├── overlay_governance.py
│   │   │   └── validation_runs.py
│   │   │
│   │   ├── services/                # Business logic layer
│   │   │   ├── __init__.py
│   │   │   ├── ecl_movement_service.py
│   │   │   ├── stage_migration_service.py
│   │   │   ├── data_quality_service.py
│   │   │   ├── parameter_validation_service.py
│   │   │   ├── portfolio_analytics_service.py
│   │   │   ├── gl_reconciliation_service.py
│   │   │   ├── overlay_governance_service.py
│   │   │   └── validation_run_service.py
│   │   │
│   │   └── api/                     # API routes
│   │       ├── __init__.py          # API router aggregation
│   │       └── endpoints/           # API endpoint handlers
│   │           ├── __init__.py
│   │           ├── ecl_movement.py
│   │           ├── stage_migration.py
│   │           ├── data_quality.py
│   │           ├── parameter_validation.py
│   │           ├── portfolio_analytics.py
│   │           ├── gl_reconciliation.py
│   │           ├── overlay_governance.py
│   │           └── validation_runs.py
│   │
│   ├── manage.py                    # Django-style management script
│   ├── run.py                       # Alternative run script
│   ├── init_db.py                   # Database initialization
│   ├── requirements.txt             # Python dependencies
│   ├── .env.example                 # Environment variables template
│   └── .env                         # Environment variables (gitignored)
│
├── frontend/                         # React frontend application
│   ├── package.json                 # Node dependencies
│   ├── vite.config.js               # Vite configuration
│   ├── tailwind.config.js           # Tailwind CSS configuration
│   ├── postcss.config.js            # PostCSS configuration
│   ├── index.html                   # HTML entry point
│   │
│   └── src/
│       ├── main.jsx                 # React entry point
│       ├── App.jsx                  # Main app component & routing
│       ├── index.css                # Global styles (Nunito font)
│       │
│       ├── api/
│       │   └── api.js               # Axios API client configuration
│       │
│       ├── components/
│       │   ├── Layout.jsx           # Main layout wrapper
│       │   └── charts/
│       │       └── WaterfallChart.jsx
│       │
│       └── pages/
│           ├── Dashboard.jsx        # Executive summary dashboard
│           ├── ECLMovementBridge.jsx
│           ├── StageMigration.jsx
│           ├── DataQuality.jsx
│           ├── ParameterValidation.jsx
│           ├── PortfolioAnalytics.jsx
│           ├── GLReconciliation.jsx
│           └── OverlayGovernance.jsx
│
├── IFRS9_VALIDATION_PACK_IMPLEMENTATION.md  # Complete specification
├── README.md                         # Project documentation
├── .gitignore                        # Git ignore rules
├── start_backend.bat                 # Windows batch file - start backend
└── start_frontend.bat                # Windows batch file - start frontend
```

---

## Backend Architecture (FastAPI)

### Application Entry Point (`backend/app/main.py`)

**Key Components:**
- FastAPI app initialization
- CORS middleware configuration
- API router inclusion (`/api/v1`)
- Health check endpoints
- Root endpoint

### Configuration (`backend/app/config.py`)

**Key Settings:**
- **DATABASE_URL**: Database connection string
- **API_HOST/PORT**: Server configuration
- **CORS_ORIGINS**: Allowed frontend origins
- **SECRET_KEY**: Security key (should be in .env)

### URL Routing

**API Routes** (`backend/app/api/__init__.py`):
- `/api/v1/ecl-movement/` → ECL Movement Bridge endpoints
- `/api/v1/stage-migration/` → Stage Migration endpoints
- `/api/v1/data-quality/` → Data Quality endpoints
- `/api/v1/parameter-validation/` → Parameter Validation endpoints
- `/api/v1/portfolio-analytics/` → Portfolio Analytics endpoints
- `/api/v1/gl-reconciliation/` → GL Reconciliation endpoints
- `/api/v1/overlay-governance/` → Overlay Governance endpoints
- `/api/v1/validation-runs/` → Validation Runs endpoints

### Core Backend Components

1. **Models** (`backend/app/models/validation_models.py`):
   - `ValidationRun`: Validation run log
   - `ValidationException`: Exception tracking
   - `ECLMovementBridge`: ECL movement results
   - `StageMigrationResult`: Stage migration analysis
   - `DataQualityScore`: Data quality metrics
   - `ParameterValidation`: Parameter validation results
   - `PortfolioAnalytics`: Portfolio analytics
   - `GLReconciliation`: GL reconciliation results
   - `Overlay`: Overlay master table
   - `OverlayApplication`: Overlay applications

2. **Schemas** (`backend/app/schemas/`):
   - Pydantic models for request/response validation
   - Type-safe API contracts

3. **Services** (`backend/app/services/`):
   - Business logic implementation
   - SQL query execution (placeholder implementations)
   - Data transformation

4. **API Endpoints** (`backend/app/api/endpoints/`):
   - RESTful API handlers
   - Request validation
   - Error handling
   - Response formatting

---

## Frontend Architecture (React)

### Application Structure

**Entry Point** (`frontend/src/main.jsx`):
- Renders React app
- Wraps with QueryClientProvider for React Query

**Main App** (`frontend/src/App.jsx`):
- React Router configuration
- Layout wrapper for all pages
- Route definitions

### Routing Structure

```
/ → Dashboard (Executive Summary)
/ecl-movement → ECL Movement Bridge
/stage-migration → Stage Migration Analysis
/data-quality → Data Quality Dashboard
/parameter-validation → Parameter Validation
/portfolio-analytics → Portfolio Analytics
/gl-reconciliation → GL Reconciliation
/overlay-governance → Overlay Governance
```

### Component Hierarchy

```
App
└── QueryClientProvider
    └── Router
        └── Layout
            ├── Sidebar (Navigation)
            └── Routes
                └── Page Components
                    └── Page-specific components & tables
```

### Key Components

1. **Layout Components**:
   - `Layout.jsx`: Main wrapper with sidebar navigation
   - Sidebar with menu items for all 7 modules

2. **Page Components**:
   - `Dashboard.jsx`: Executive summary with key metrics
   - `ECLMovementBridge.jsx`: ECL movement analysis with waterfall chart
   - `StageMigration.jsx`: Stage migration tracking and red flags
   - `DataQuality.jsx`: Data quality scorecard
   - `ParameterValidation.jsx`: PD/LGD/EAD validation
   - `PortfolioAnalytics.jsx`: Risk intelligence
   - `GLReconciliation.jsx`: Finance reconciliation
   - `OverlayGovernance.jsx`: Overlay management

3. **Shared Components**:
   - `WaterfallChart.jsx`: Recharts-based waterfall visualization

### API Integration (`frontend/src/api/api.js`)

- Axios instance configured with base URL
- API functions for all endpoints
- Error handling
- Request/response interceptors (if needed)

---

## Database Models

### Core Validation Tables

1. **validation_runs**: Validation run log
2. **validation_exceptions**: Exception tracking
3. **ecl_movement_bridge**: ECL movement results
4. **stage_migration_results**: Stage migration analysis
5. **data_quality_scores**: Data quality metrics
6. **parameter_validation**: Parameter validation results
7. **portfolio_analytics**: Portfolio analytics
8. **gl_reconciliation**: GL reconciliation results
9. **ifrs9_overlays**: Overlay master table
10. **ifrs9_overlay_applications**: Overlay applications

See `backend/app/models/validation_models.py` for complete schema definitions.

---

## API Structure

### REST API Endpoints

All endpoints are prefixed with `/api/v1/`

#### ECL Movement Bridge
- `GET /api/v1/ecl-movement/bridge` - Get ECL movement bridge
- `GET /api/v1/ecl-movement/components` - Get movement components

#### Stage Migration
- `GET /api/v1/stage-migration/summary` - Get migration summary
- `GET /api/v1/stage-migration/by-portfolio` - Get by portfolio
- `GET /api/v1/stage-migration/red-flags` - Get red flag exceptions

#### Data Quality
- `GET /api/v1/data-quality/scorecard` - Get quality scorecard
- `GET /api/v1/data-quality/checks` - Get quality checks detail
- `GET /api/v1/data-quality/exceptions/{check_id}` - Get exceptions

#### Parameter Validation
- `GET /api/v1/parameter-validation/pd-summary` - PD validation summary
- `GET /api/v1/parameter-validation/pd-heatmap` - PD segment heatmap
- `GET /api/v1/parameter-validation/lgd-summary` - LGD validation
- `GET /api/v1/parameter-validation/ead-summary` - EAD validation

#### Portfolio Analytics
- `GET /api/v1/portfolio-analytics/top-ecl-drivers` - Top ECL drivers
- `GET /api/v1/portfolio-analytics/high-risk-sectors` - High-risk sectors
- `GET /api/v1/portfolio-analytics/watchlist-exposures` - Watchlist
- `GET /api/v1/portfolio-analytics/restructured-book` - Restructured book
- `GET /api/v1/portfolio-analytics/concentration-risk` - Concentration risk

#### GL Reconciliation
- `GET /api/v1/gl-reconciliation/ecl-reconciliation` - ECL reconciliation
- `GET /api/v1/gl-reconciliation/iis-alignment` - IIS alignment
- `GET /api/v1/gl-reconciliation/writeoff-movement` - Write-off movement

#### Overlay Governance
- `GET /api/v1/overlay-governance/summary` - Overlay summary
- `GET /api/v1/overlay-governance/detail/{overlay_id}` - Overlay detail
- `GET /api/v1/overlay-governance/directional-consistency` - Consistency check
- `POST /api/v1/overlay-governance/create` - Create overlay

#### Validation Runs
- `GET /api/v1/validation-runs/` - List validation runs
- `GET /api/v1/validation-runs/{run_id}` - Get run details
- `POST /api/v1/validation-runs/` - Create validation run

### API Documentation

- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`
- **Health Check**: `http://localhost:8000/health`

---

## Key Features

### 7 Core Modules

1. **Executive ECL Movement Bridge**
   - Opening ECL → Closing ECL movement analysis
   - Stage migration impact
   - Parameter changes impact
   - Waterfall visualization

2. **Stage Migration Analysis**
   - Stage movement tracking
   - Red flag detection
   - Portfolio-level breakdown
   - Exception management

3. **Data Quality & Completeness Dashboard**
   - Portfolio-level quality scores
   - Data quality checks detail
   - Exception tracking
   - Trend analysis

4. **Parameter Reasonability Testing**
   - PD validation (vs observed defaults)
   - LGD validation (vs recovery trends)
   - EAD validation (CCF stability)
   - Segment heatmaps

5. **Portfolio Analytics & Risk Intelligence**
   - Top 20 ECL drivers
   - High-risk sector analysis
   - Watchlist exposures
   - Concentration risk

6. **GL & Finance Reconciliation**
   - ECL vs GL reconciliation
   - Interest in Suspense alignment
   - Write-off movement check

7. **Overlay Governance**
   - Overlay summary and tracking
   - Business rationale documentation
   - Directional consistency checks
   - Approval workflow

---

## Configuration Files

### Backend Configuration

**`backend/app/config.py`**:
- Database configuration
- CORS settings
- API settings
- Security settings

**`backend/manage.py`**:
- Django-style management script
- Commands: `runserver`, `initdb`, `install`

**`backend/.env`**:
- Database credentials
- API configuration
- Secret keys

### Frontend Configuration

**`frontend/vite.config.js`**:
- Vite build configuration
- React plugin
- Dev server port: 5173
- Proxy to FastAPI backend: `http://localhost:8000`

**`frontend/tailwind.config.js`**:
- Tailwind CSS configuration
- Nunito font as default sans-serif

**`frontend/package.json`**:
- Dependencies
- Scripts: `dev`, `build`, `preview`, `lint`

---

## Dependencies

### Python Dependencies (`backend/requirements.txt`)
```
fastapi>=0.104.0
uvicorn[standard]>=0.24.0
sqlalchemy>=2.0.0
pymysql>=1.1.0
python-dotenv>=1.0.0
pydantic>=2.5.0
pydantic-settings>=2.1.0
pandas>=2.1.0
numpy>=1.26.0
python-multipart>=0.0.6
reportlab>=4.0.0
openpyxl>=3.1.0
python-jose[cryptography]>=3.3.0
passlib[bcrypt]>=1.7.4
email-validator>=2.1.0
```

### Node Dependencies (`frontend/package.json`)

**Production**:
- `react`: ^18.2.0
- `react-dom`: ^18.2.0
- `react-router-dom`: ^6.20.0
- `axios`: ^1.6.2
- `@tanstack/react-query`: ^5.12.2
- `recharts`: ^2.10.3
- `date-fns`: ^2.30.0
- `react-datepicker`: ^4.24.0
- `lucide-react`: ^0.294.0

**Development**:
- `@vitejs/plugin-react`: ^4.2.1
- `vite`: ^5.0.8
- `eslint`: ^8.55.0
- `tailwindcss`: ^3.3.6
- `autoprefixer`: ^10.4.16
- `postcss`: ^8.4.32

---

## Deployment Structure

### Development Setup

1. **Backend**:
   ```bash
   cd backend
   python manage.py runserver
   ```
   Runs on `http://localhost:8000`

2. **Frontend**:
   ```bash
   cd frontend
   npm run dev
   ```
   Runs on `http://localhost:5173`

### Production Setup

1. **Build Frontend**:
   ```bash
   cd frontend
   npm run build
   ```
   Output: `frontend/dist/`

2. **Run Database Migrations**:
   ```bash
   cd backend
   python init_db.py
   ```

3. **Run Backend Server**:
   ```bash
   cd backend
   uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
   Or use production WSGI server (Gunicorn, etc.)

### Database Setup

1. **MySQL/PostgreSQL**:
   - Configure connection in `backend/.env`
   - Run `python init_db.py` to create tables
   - Update service layer with actual SQL queries

---

## Key Workflows

### 1. Running Validation Pack

1. User navigates to Dashboard
2. Selects date range and run keys
3. System fetches data from `fct_reporting_lines` table
4. Validation calculations executed
5. Results displayed in respective modules
6. Exceptions flagged and tracked

### 2. ECL Movement Bridge Flow

1. Fetch current and prior period ECL data
2. Calculate stage migration impacts
3. Calculate parameter change impacts
4. Generate movement bridge table
5. Display waterfall chart visualization

### 3. Data Quality Check Flow

1. Execute data quality checks (DQ001-DQ010)
2. Calculate quality scores per portfolio
3. Flag exceptions by severity
4. Track trends period-over-period
5. Generate scorecard dashboard

---

## Security Considerations

1. **CORS**: Configured for specific frontend origins
2. **Environment Variables**: Sensitive data in `.env` (gitignored)
3. **SQL Injection**: SQLAlchemy ORM protection
4. **XSS**: React escapes by default
5. **Input Validation**: Pydantic schema validation
6. **Secret Key**: Should be in environment variables

---

## Migration Checklist

When setting up this system:

1. ✅ Copy project structure
2. ✅ Install Python dependencies (`requirements.txt`)
3. ✅ Install Node dependencies (`frontend/package.json`)
4. ✅ Configure database settings in `.env`
5. ✅ Run database initialization (`python init_db.py`)
6. ✅ Configure CORS settings for frontend URL
7. ✅ Update service layer with actual SQL queries
8. ✅ Connect to `fct_reporting_lines` data source
9. ✅ Build frontend (`npm run build`)
10. ✅ Test API endpoints (`/docs`)
11. ✅ Test frontend routes
12. ✅ Configure production server (if deploying)

---

## Additional Notes

- The system follows the specification in `IFRS9_VALIDATION_PACK_IMPLEMENTATION.md`
- Service layer contains placeholder implementations - replace with actual SQL
- Frontend uses Nunito font throughout
- All 7 modules are fully implemented with API endpoints
- Dashboard provides executive summary view
- System designed for monthly validation pack generation
- PDF generation capability available via ReportLab

---

**Last Updated**: February 18, 2026
**System Version**: 1.0
**FastAPI Version**: 0.104.0+
**React Version**: 18.2.0
