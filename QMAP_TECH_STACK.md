# QMAP Application — Tech Stack Report

**QMAP (Quality Management Audit Platform)** is a full-stack web application for managing the complete lifecycle of quality audits at **L&T Construction** — planning, scheduling, conducting ISO 9001 checklist-based audits, generating AI-assisted PDF reports, and tracking non-conformance findings to closure.

---

## 1. Backend

### 1.1 Runtime
| Technology | Value |
|---|---|
| Language | **Python 3.11.9** (primary venv: `backend/env/`) |
| Web Framework | **Django 4.2.27** (requirements.txt) / 5.2.14 (installed in venv) |
| REST API Framework | **Django REST Framework 3.16.1** / 3.17.1 |
| ASGI Server | **Daphne 4.1.2** |
| WSGI | `qmap_backend.wsgi.application` |

### 1.2 Database
| Property | Value |
|---|---|
| Primary Engine | **Microsoft SQL Server** via `mssql-django 1.5` |
| ODBC Driver | `ODBC Driver 17 for SQL Server` |
| Local Instance | `localhost\SQLEXPRESS`, database `qmap_vapt_db` |
| Authentication (Local) | Windows Authentication (trusted connection) |
| Production Target | Azure SQL Server (`ltc-cdp-prod-sql.database.windows.net`, database `QMAP_RBF_DB`) |
| Legacy | SQLite (commented out in settings) |

### 1.3 Installed Packages (requirements.txt)

| Package | Version | Purpose |
|---|---|---|
| `Django` | 4.2.27 | Web framework |
| `djangorestframework` | 3.16.1 | REST API |
| `django-cors-headers` | 4.9.0 | CORS handling |
| `mssql-django` | 1.5 | Microsoft SQL Server backend |
| `pyodbc` | 5.3.0 | ODBC database driver |
| `Pillow` | 12.0.0 | Image processing |
| `daphne` | 4.1.2 | ASGI server |
| `asgiref` | 3.11.0 | ASGI reference implementation |
| `sqlparse` | 0.5.3 | SQL parser |
| `pytz` / `tzdata` | — | Timezone support |
| `typing_extensions` | 4.15.0 | Type hints |

### 1.4 Additional Dev/Prod Packages (venv)

| Package | Version | Purpose |
|---|---|---|
| `openai` | 1.51.0 | Azure OpenAI integration (AI audit summaries) |
| `python-dotenv` | 1.0.1 | `.env` file loading |
| `reportlab` | 4.2.2 | PDF generation (alternative to xhtml2pdf) |
| `xhtml2pdf` | — | Primary server-side PDF generation |
| `lxml` | 6.1.0 | XML/HTML processing for PDF |
| `python-pptx` | 1.0.2 | PowerPoint generation |
| `openpyxl` | 3.1.5 | Excel file handling |
| `pandas` | 2.2.3 | Data analysis |
| `numpy` | 1.26.4 | Numerical processing |
| `plotly` | 6.7.0 | Charting in reports |
| `kaleido` | 0.2.1 | Static image export for Plotly charts |
| `APScheduler` | 3.10.4 | Task scheduling |
| `httpx` | 0.27.2 | Async HTTP client |
| `python-jose` | 3.3.0 | JWT (available, not actively used) |
| `passlib` / `bcrypt` | — | Password hashing utilities |

### 1.5 Django Configuration

#### INSTALLED_APPS
```
django.contrib.admin
django.contrib.auth
django.contrib.contenttypes
django.contrib.sessions
django.contrib.messages
django.contrib.staticfiles
rest_framework
rest_framework.authtoken
corsheaders
accounts          (custom user auth, profiles, notifications, delegations)
context_audit     (core audit domain models, serializers, views, sanitizer)
```

#### MIDDLEWARE (in order)
```
SecurityMiddleware
CorsMiddleware (custom: CORS_ALLOW_ALL_ORIGINS = True)
SessionMiddleware
CommonMiddleware
CsrfViewMiddleware
AuthMiddleware
MessageMiddleware
XFrameOptionsMiddleware
```

#### REST Framework
```python
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'accounts.authentication.ExpiringTokenAuthentication',   # custom token with inactivity timeout
        'rest_framework.authentication.SessionAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'login': '30/min',
    },
}
```

### 1.6 Django Apps & Models

#### `accounts` app
| Model | Key Fields |
|---|---|
| `UserProfile` | user (OneToOne), full_name, phone_number, profile_picture, role, unit_name, failed_login_attempts, locked_until, last_activity |
| `Delegation` | delegator, delegate, start_date, end_date, auto_remove, status |
| `Notification` | user (FK), message, is_read, created_at |
| `PasswordHistory` | user (FK), password_hash, created_at |
| `RegistrationWhitelist` | email (unique), role, created_at |

#### `context_audit` app
| Model | Key Fields |
|---|---|
| `BusinessUnit` | name (unique), unit_type (project / hq_function) |
| `UserContextProfile` | user (FK), unit (FK), role |
| `Department` | name (unique) |
| `ProjectAssignment` | user (FK), unit (FK), department (FK), role |
| `AuditPlan` | audit_type, created_by (FK), business_units (M2M), projects/departments/hq_functions/audit_months (JSON) |
| `AuditSlot` | unit_name, business_unit, month, year, status, audit_type, auditor (JSON), dates, history (JSON), agenda (JSON), departments (JSON), lead_auditor, support_auditors (JSON), execution_data (JSON) |
| `AuditFinding` | audit_slot (FK), clause, description, category, status |
| `AuditReportMeta` | audit_slot (OneToOne), document_number, site_photo, signatures, annexure_photos (JSON), ai_summary (JSON), finding_categories (JSON) |

### 1.7 API Endpoints

#### Accounts (`/api/`)
`register/`, `login/`, `captcha-challenge/`, `logout/`, `profile/`, `change-password/`, `request-reset-email/`, `reset-password-confirm/`, `auditors/`, `auditees/`, `notifications/`, `delegations/`, `superadmin/users/`

#### Context Audit (`/api/audit/`)
`plans/`, `slots/`, `units/`, `profiles/`, `departments/`, `hq-functions/`, `hq-projects/`, `assignments/`

### 1.8 Security & Authentication

| Feature | Implementation |
|---|---|
| Token Auth | Custom `ExpiringTokenAuthentication` — 30 min inactivity timeout |
| Password Complexity | `ComplexityValidator`: uppercase, lowercase, digit, special character |
| Password History | `PasswordHistoryValidator`: blocks reuse of last 5 passwords |
| Max Password Length | `MaxLengthValidator`: 128 characters |
| Account Lockout | 5 failed attempts → 15 minute lockout |
| Progressive Delay | 1s base per failed attempt (capped at 5s) |
| CAPTCHA | Math challenge with signed JWT token (5 min expiry), triggered after 1 failed attempt |
| Rate Limiting | Login: 30 requests/min |
| XSS Prevention | Server-side `html.escape()` via `sanitizer.py` on ALL user-controlled fields |
| Cookie Security | `SESSION_COOKIE_HTTPONLY = True`, `SESSION_COOKIE_SAMESITE = 'Lax'`, `CSRF_COOKIE_HTTPONLY = True`, `CSRF_COOKIE_SAMESITE = 'Lax'` |
| Timing-safe Login | Fixed 0.5s delay on user-not-found to prevent user enumeration |

### 1.9 PDF Generation
| Method | Technology | Location |
|---|---|---|
| Server-side | **xhtml2pdf** (pisa) | `POST /api/audit/slots/{id}/export_pdf/` using `report_template.html` |
| Client-side | **html2pdf.js** 0.14.0 | `ReportPDFDownload.js`, `InternalReportPDFDownload.js` |

### 1.10 AI Integration
| Feature | Details |
|---|---|
| Library | `openai` v1.51.0 (AzureOpenAI client) |
| Endpoint | `POST /api/audit/slots/{id}/generate_ai_summary/` |
| Config | `AZURE_OPENAI_KEY`, `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_DEPLOYMENT_NAME` (env vars) |
| API Version | `2024-02-15-preview` |
| Response Format | JSON with 5 keys: General Considerations, Strengths/Good Practices, Key Observations, Recommendations, Conclusion |
| Fallback | Simulated text if credentials are missing |

### 1.11 Email
| Setting | Value |
|---|---|
| Backend | `smtp.EmailBackend` |
| Host | `smtp.gmail.com:587` (TLS) |
| Username | `qmapsupport@gmail.com` |
| Auth | Gmail App Password |

---

## 2. Frontend

### 2.1 Core
| Technology | Version | Notes |
|---|---|---|
| **React** | 19.2.4 | UI library |
| **Create React App** | react-scripts 5.0.1 | Build tooling / bundler |
| **Node / npm** | — | Runtime (managed via `package-lock.json`) |
| **Dev Port** | 3010 | Configured in `frontend/.env` |

### 2.2 npm Dependencies

| Package | Version | Purpose |
|---|---|---|
| `react` / `react-dom` | ^19.2.4 | Core UI framework |
| `react-router-dom` | ^7.13.0 | Client-side routing (SPA) |
| `axios` | ^1.13.5 | HTTP client with interceptors (token auth, 401 redirect) |
| `chart.js` | ^4.5.1 | Charting library |
| `react-chartjs-2` | ^5.3.1 | React wrapper for Chart.js |
| `chartjs-plugin-datalabels` | ^2.2.0 | Data labels on charts |
| `html2pdf.js` | ^0.14.0 | Client-side PDF generation |
| `lucide-react` | ^0.575.0 | Icon library |
| `react-datepicker` | ^9.1.0 | Date picker UI |
| `react-dropzone` | ^15.0.0 | File drag-and-drop upload |
| `react-select` | ^5.10.2 | Multi-select / searchable dropdowns |
| `react-toastify` | ^11.0.5 | Toast notifications |
| `styled-components` | ^6.3.11 | CSS-in-JS styling |
| `web-vitals` | ^2.1.4 | Web performance metrics |
| `@testing-library/react` | ^16.3.2 | React component testing |
| `@testing-library/jest-dom` | ^6.9.1 | DOM matchers for Jest |

### 2.3 Frontend Architecture
- **SPA** with Context-based authentication via `src/context/AuditContext.js`
- **Token storage**: `localStorage` via `src/utils/auth.js`
- **API base URL**: `http://127.0.0.1:8000/api` (configurable via `REACT_APP_API_URL`)
- **Axios interceptors**: Request interceptor auto-injects `Authorization: Token <token>`, response interceptor redirects to `/login` on 401

### 2.4 Frontend Routes & Roles

| Route | Component | Required Roles |
|---|---|---|
| `/login` | LoginPage | None |
| `/register` | RegisterPage | None |
| `/forgot-password` | ForgotPasswordPage | None |
| `/reset-password-confirm` | ResetPasswordConfirmPage | None |
| `/profile` | ProfilePage | Any authenticated |
| `/dashboard` | Dashboard | Any authenticated |
| `/audit-plan` | AuditPlan | HQ QA Manager, Internal QA Manager, Super Admin |
| `/audit-schedule` | AuditSchedule | Any authenticated |
| `/auditee-response` | AuditeeResponse | Any authenticated |
| `/conducting-audit` | ConductingAudit | Auditor, QA Managers, Auditee, HOD, Coordinator |
| `/report-generation` | ReportGeneration | Auditor, QA Managers, Auditee, Super Admin |
| `/admin/users` | UserManagement | Super Admin |
| `/admin/delegations` | DelegationManagement | Super Admin |
| `/admin/hq-functions` | HqFunctionManagement | Super Admin |
| `/admin/hq-projects` | HqProjectManagement | Super Admin |
| `/admin/departments` | DepartmentManagement | Super Admin |

### 2.5 Build Output
Two build versions exist:

- **`backend/frontend_build/`** — Active build served by Django:
  - `static/js/main.05474038.js`
  - `static/css/main.be17e495.css`

- **`docs/frontend_build/`** — Documentation/backup build:
  - `static/js/main.9b7640f1.js`
  - `static/css/main.2401a2a7.css`

---

## 3. Infrastructure & Dev Environment

### 3.1 Local Development Setup
| Service | Host | Port | Notes |
|---|---|---|---|
| Django API | `127.0.0.1` | 8000 | `manage.py runserver 0.0.0.0:8000` |
| React Dev Server | `127.0.0.1` | 3010 | `npm start` with CRA proxy |
| SQL Server | `localhost\SQLEXPRESS` | 1433 | Windows Authentication |

### 3.2 Deployment Targets
| Component | Target |
|---|---|
| Database (Prod) | **Azure SQL Server** (`ltc-cdp-prod-sql.database.windows.net:1433`) |
| Application Server | Not containerized — likely Azure App Service or Windows VM |
| No Docker / No Kubernetes | Pure Django + CRA deployment |

### 3.3 Environment Files
- `frontend/.env`: `PORT=3010`, `REACT_APP_API_URL=http://127.0.0.1:8000`
- `backend/.env`: `OPENAI_API_KEY=sk-your-openai-api-key-goes-here` (placeholder)

---

## 4. Key Architecture Decisions

| Decision | Rationale |
|---|---|
| **Django + DRF** over FastAPI/Flask | Rapid CRUD generation via ModelSerializers/ViewSets, built-in admin, mature ecosystem |
| **SQL Server** over PostgreSQL | Enterprise L&T requirement — Azure SQL compatibility |
| **mssql-django** over django-pyodbc-azure | Actively maintained, Django 4.x support |
| **Token auth** over JWT | Simpler implementation for SPA, inactivity timeout easily enforced server-side |
| **xhtml2pdf** over WeasyPrint/ReportLab | HTML/CSS-based PDF templates reusing existing frontend markup |
| **html.escape()** over bleach | Audit slots are data fields (not rich text) — simple escaping is sufficient and avoids extra dependencies |
| **CAPTCHA math challenge** over reCAPTCHA | No external dependency, works offline, sufficient for rate-limiting bypass prevention |
| **Styled Components** over CSS Modules | Dynamic theming, component-scoped styles, avoids class name collisions |
| **Create React App** over Vite/Next.js | Original project bootstrap (CRA was standard at the time); no SSR needed for dashboard app |
| **Azure OpenAI** over OpenAI | Enterprise Azure subscription; data residency compliance |
| **Separate frontend build** over SPA served by Django | Simple static file serving; no Node runtime needed in production |
