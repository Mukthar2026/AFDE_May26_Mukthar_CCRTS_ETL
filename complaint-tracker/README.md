# Customer Complaint & Resolution Tracking System

A full-stack complaint management platform with ETL-powered analytics dashboard.

**Stack:** Node.js · Express · React 18 · MySQL 8 · Python 3 · Pandas

---

## Quick Start

### Prerequisites
- Node.js 18+, Python 3.9+, MySQL 8.0

### 1 — Database setup
```bash
cd backend
npm install
npm run migrate           # create Phase 1 tables
npm run seed              # insert default users & categories
npm run migrate:analytics # create Phase 2 analytics tables
```

### 2 — Generate dataset & run Node ETL
```bash
npm run seed:dataset      # generate 267 synthetic complaint records
npm run etl               # populate analytics tables via Node.js ETL
```

### 3 — Python ETL (Phase 2)
```bash
pip install -r etl_python/requirements.txt

# Export MySQL data to CSV input files
python etl_python/export_datasets.py

# Run the full Python ETL pipeline
python etl_python/pipeline.py

# Regenerate charts and screenshots
python etl_python/generate_screenshots.py

# Regenerate PDF report
python etl_python/generate_report.py
```

### 4 — Start servers
```bash
# Terminal 1 — Backend (port 4000)
cd backend && npm run dev

# Terminal 2 — Frontend (port 3000)
cd frontend && npm start
```

Open **http://localhost:3000** and log in with any demo account below.

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@complainttracker.com | Admin@1234 |
| Support Agent | agent@complainttracker.com | Agent@1234 |
| Supervisor | supervisor@complainttracker.com | Supervisor@1234 |
| Customer | customer@complainttracker.com | Customer@1234 |

---

## Project Structure

```
complaint-tracker/
├── backend/                     # Node.js / Express API (port 4000)
│   ├── src/
│   │   ├── config/              # DB connection, migrations, seed
│   │   ├── controllers/         # Auth, complaints, users, analytics
│   │   ├── etl/                 # Node.js ETL (extract/transform/load)
│   │   ├── middleware/          # JWT authentication
│   │   ├── routes/              # All API routes
│   │   └── utils/               # Notifications helper
│   └── .env                     # DB credentials (port 4000)
│
├── frontend/                    # React 18 SPA (port 3000)
│   └── src/
│       ├── pages/               # Dashboard, Complaints, Analytics, …
│       ├── components/          # Layout, Sidebar
│       ├── context/             # AuthContext (JWT)
│       └── utils/               # Axios API client
│
├── datasets/                    # CSV input files for Python ETL
│   ├── complaints_raw.csv       # 267 complaint records
│   ├── customers.csv            # 21 customer profiles
│   ├── agents.csv               # 6 support agents
│   ├── categories.csv           # 14 complaint categories
│   ├── feedback.csv             # 114 satisfaction ratings
│   └── sla_rules.csv            # 4 SLA threshold rules
│
├── etl_python/                  # Python ETL pipeline (Phase 2)
│   ├── extract.py               # Reads CSV files into DataFrames
│   ├── transform.py             # Pandas cleaning + feature engineering
│   ├── load.py                  # Upserts into MySQL analytics tables
│   ├── pipeline.py              # Orchestrator (Extract → Transform → Load)
│   ├── export_datasets.py       # MySQL → CSV export utility
│   ├── generate_screenshots.py  # Matplotlib chart/screenshot generator
│   ├── generate_report.py       # PDF submission report generator
│   └── requirements.txt         # Python dependencies
│
├── screenshots/                 # Generated PNG dashboard screenshots
│   ├── 01_etl_execution.png
│   ├── 02_dashboard_overview.png
│   ├── 03_sla_analysis.png
│   ├── 04_category_analysis.png
│   ├── 05_agent_performance.png
│   └── 06_resolution_trends.png
│
└── reports/
    └── Phase2_Submission_Report.pdf
```

---

## ETL Workflow (Python — Phase 2)

```
datasets/*.csv
      │
      ▼  etl_python/extract.py
  [EXTRACT]
  • Read 6 CSV files with pandas.read_csv()
  • Parse datetime columns
  • Returns raw DataFrames (267 complaints, 114 feedback …)
      │
      ▼  etl_python/transform.py
  [TRANSFORM]
  • Drop rows with null created_at
  • Standardise priority / status strings
  • Compute resolution_hours  = (resolved_at − created_at) / 3600
  • Detect is_sla_breached     = compare_time > sla_deadline
  • Compute breach_hours       = (compare_time − sla_deadline) / 3600
  • Extract month_year, quarter, year time dimensions
  • Merge customer ratings from feedback CSV
  • Aggregate → analytics_sla_reports  (241 rows: date × priority)
  • Aggregate → analytics_agent_performance  (60 rows: month × agent)
      │
      ▼  etl_python/load.py
  [LOAD]
  • Open MySQL connection via SQLAlchemy
  • Log ETL job start in etl_job_log
  • Upsert 267 rows → analytics_complaints
      (ON DUPLICATE KEY UPDATE all computed fields)
  • Upsert 241 rows → analytics_sla_reports
  • Upsert  60 rows → analytics_agent_performance
  • Update etl_job_log with status=completed + duration
      │
      ▼  React Dashboard (/analytics)
  [VISUALISE]
  • Admin / Supervisor / Quality Team see live charts
  • Tabs: Overview · SLA Analysis · Categories · Trends · Agents
```

### Analytics tables populated

| Table | Rows | Description |
|---|---|---|
| `analytics_complaints` | 267 | One enriched row per complaint |
| `analytics_sla_reports` | 241 | Daily SLA breach aggregation by priority |
| `analytics_agent_performance` | 60 | Monthly agent KPI rollup |
| `etl_job_log` | 3+ | Job history with duration and record counts |

---

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/login` | — | Login, returns JWT |
| POST | `/api/auth/register` | — | Register as customer |
| GET | `/api/complaints` | JWT | List complaints (role-filtered) |
| POST | `/api/complaints` | JWT | File new complaint |
| GET | `/api/complaints/stats` | JWT | Dashboard KPIs |
| PUT | `/api/complaints/:id/status` | JWT | Update status |
| PUT | `/api/complaints/:id/assign` | JWT Admin | Assign agent |
| PUT | `/api/complaints/:id/escalate` | JWT | Escalate |
| GET | `/api/analytics/dashboard` | JWT Admin | Analytics overview |
| GET | `/api/analytics/sla-report` | JWT Admin | SLA breach report |
| GET | `/api/analytics/agent-performance` | JWT Admin | Agent KPIs |
| POST | `/api/analytics/etl/run` | JWT Admin | Trigger Node ETL |

---

## Screenshots

| File | Description |
|------|-------------|
| `screenshots/01_etl_execution.png` | Python ETL terminal output |
| `screenshots/02_dashboard_overview.png` | Analytics KPI overview |
| `screenshots/03_sla_analysis.png` | SLA breach analysis |
| `screenshots/04_category_analysis.png` | Complaints by category |
| `screenshots/05_agent_performance.png` | Agent KPI dashboard |
| `screenshots/06_resolution_trends.png` | Resolution time trends |

Full submission report: `reports/Phase2_Submission_Report.pdf`
