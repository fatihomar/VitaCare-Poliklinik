# VitaCare Poliklinik — Clinic & Appointment Management System

A full-stack medical polyclinic management web application enabling patients to book and manage appointments online and doctors to oversee schedules, patient lists, and appointment workflows through a role-protected dashboard.

**Live Demo:** https://vitacare-web-production.up.railway.app

---

## Architecture

VitaCare Poliklinik follows a decoupled full-stack architecture:

- **Backend (`backend/`):** Django + Django REST Framework API handling authentication, role-based authorization, business logic, slot availability, and double-booking protection.
- **Frontend (`frontend/`):** React + Vite SPA with Tailwind CSS, React Router role guards, and a centralized Axios client with automatic CSRF handling and single-flight JWT refresh.
- **Database:** SQLite for local development and managed PostgreSQL (`DATABASE_URL`) in production.
- **Deployment:** Multi-stage Docker build serving the compiled React SPA and Django API from a single HTTPS origin on Railway (eliminating cross-origin cookie/CORS issues across browsers).

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 5, React Router 7, Tailwind CSS 3, Axios, Lucide Icons, Heroicons |
| **Backend** | Python 3.13, Django 6, Django REST Framework, SimpleJWT, Argon2 (`argon2-cffi`), WhiteNoise, Gunicorn |
| **Database** | SQLite (Local), PostgreSQL (Production via `dj-database-url` + `psycopg`) |
| **Testing & Quality** | Django `APITestCase`, Vitest, React Testing Library, ESLint |
| **Deployment** | Docker (Multi-stage), Railway |

---

## Features

### Guest
- Clinic overview, services showcase, About section, and KVKK / Privacy / Contact modals
- Email/password login and patient registration with strong password complexity validation

### Patient Portal (`/appointment`)
- Real-time personal metrics (Upcoming, Past, Cancelled appointments)
- Browse active doctors and query real-time available vs. booked time slots per doctor and date
- Book appointments with optional notes while preventing past-date and duplicate bookings
- View appointment details, update appointment notes, cancel active appointments, and edit profile details
- Strict privacy isolation (patients can only view and manage their own appointments)

### Doctor Dashboard (`/dashboard`)
- Live clinic metrics computed directly from the database (Total, Today, Upcoming/Pending, Completed/Cancelled)
- Search by patient name, department, or notes, and filter by status (`All`, `Pending`, `Confirmed`, `Completed`, `Cancelled`)
- Inspect appointment details, confirm/complete/cancel appointments with state-transition validation, and create manual appointments
- View patient directory derived from clinic records and manage account details

---

## Security Highlights

- **Password Security:** Argon2id primary password hashing with complexity and user-attribute similarity validation.
- **Session & Token Security:** JWT access & refresh tokens stored exclusively in `HttpOnly` cookies (never stored in `localStorage` and never returned in JSON bodies), with automatic refresh token rotation and blacklisting on refresh/logout.
- **CSRF Protection:** Enforced on cookie-authenticated unsafe HTTP requests with `CSRF_TRUSTED_ORIGINS` and automatic `X-CSRFToken` header injection.
- **Role-Based Access Control:** Secure-by-default DRF permissions (`IsAuthenticated`), backend role checks (`IsDoctor` / patient scoping), and frontend `ProtectedRoute` guards.
- **Data Integrity:** Atomic transactions combined with a database-level partial `UniqueConstraint` (`unique_active_doctor_appointment`) preventing double bookings while allowing cancelled slots to be rebooked.
- **Environment Isolation:** Secrets, debug flags, allowed hosts, and cookie security flags loaded via environment variables.

---

## API Endpoints

| Endpoint | Method | Access | Description |
|---|---|---|---|
| `/api/health/` | `GET` | Public | Health check |
| `/api/auth/csrf/` | `GET` | Public | Issue CSRF cookie & token |
| `/api/auth/register/` | `POST` | Public | Register a new patient account |
| `/api/auth/login/` | `POST` | Public | Authenticate user & set HttpOnly JWT cookies |
| `/api/auth/logout/` | `POST` | Public | Blacklist refresh token & clear cookies |
| `/api/auth/token/refresh/` | `POST` | Public | Rotate tokens from HttpOnly refresh cookie |
| `/api/auth/me/` | `GET`, `PATCH` | Authenticated | Retrieve or update current user profile |
| `/api/accounts/doctors/` | `GET` | Public | List active doctors and specialties |
| `/api/appointments/` | `GET`, `POST` | Authenticated | List role-scoped appointments or book a new one |
| `/api/appointments/<id>/` | `GET`, `PATCH`, `DELETE` | Role-scoped | View, update status/notes, or delete (doctor only) |
| `/api/appointments/<id>/cancel/` | `POST` | Owner / Doctor | Cancel a pending or confirmed appointment |
| `/api/appointments/available-slots/` | `GET` | Authenticated | Query available & booked slots (`?doctor=&date=`) |

---

## Project Structure

```text
VitaCare-Poliklinik/
├── Dockerfile              # Multi-stage Vite + Django production image
├── .dockerignore
├── .railwayignore
├── .gitignore
├── backend/
│   ├── backend/            # Django settings, root URLs, WSGI/ASGI
│   ├── accounts/           # Custom User, DoctorProfile, JWT Cookie auth, permissions, tests
│   ├── appointments/       # Appointment model, migrations, validation, viewset, tests
│   ├── .env.example
│   ├── manage.py
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api/            # Centralized Axios client (CSRF + single-flight refresh)
    │   ├── assets/         # Bundled clinic visual assets
    │   ├── components/     # Auth forms, Dashboard UI, Sidebar, Header, ProtectedRoute
    │   ├── context/        # AuthProvider & useAuth hook
    │   ├── pages/          # LandingPage, AuthPage, AppointmentPage, Dashboard
    │   └── test/           # Vitest + React Testing Library suite
    ├── .env.example
    ├── .eslintrc.cjs
    ├── package.json
    └── vite.config.js
```

---

## Local Setup

### Prerequisites
- Python 3.13+
- Node.js 20+ and npm

### 1. Backend
```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
# source venv/bin/activate

copy .env.example .env
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

### 2. Frontend
```bash
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

---

## Testing & Code Quality

### Backend (18 automated tests)
```bash
cd backend
python manage.py check
python manage.py test accounts appointments
```

### Frontend (8 automated tests + ESLint + Build)
```bash
cd frontend
npm run lint
npm test
npm run build
```

---

## Deployment (Docker / Railway)

The root `Dockerfile` builds the Vite frontend (`VITE_API_URL=/api`) and bundles it with the Django + Gunicorn + WhiteNoise backend on a single port (`$PORT`).

Required production environment variables:
- `DJANGO_ENV=production`
- `DJANGO_DEBUG=False`
- `DJANGO_SECRET_KEY=<strong-random-secret>`
- `DATABASE_URL=<postgresql-connection-string>`
- `AUTH_COOKIE_SECURE=True`
- `AUTH_COOKIE_SAMESITE=Lax`
- `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`

Optional initial doctor seeding on first boot:
- `INITIAL_DOCTOR_EMAIL`, `INITIAL_DOCTOR_PASSWORD`, `INITIAL_DOCTOR_FIRST_NAME`, `INITIAL_DOCTOR_LAST_NAME`, `INITIAL_DOCTOR_SPECIALTY`

---

## Author
**Fatih Omar**
