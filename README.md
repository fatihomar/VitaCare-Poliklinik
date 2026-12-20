# VitaCare Poliklinik

VitaCare Poliklinik is a full-stack web application designed to manage clinic operations and patient appointments. Patients can register, browse available doctors and time slots, book and cancel appointments, while doctors can manage their schedules and appointment statuses from a dedicated dashboard.

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Axios
- **Backend:** Django 6, Django REST Framework, SimpleJWT (HttpOnly Cookies + Rotation/Blacklist), Argon2
- **Database:** SQLite

## Features

- Role-based authentication (Patient / Doctor) with HttpOnly JWT cookies, token rotation/blacklisting, and CSRF protection
- Real-time doctor listing and available/booked time slot discovery
- Double-booking prevention via database constraints and atomic transactions
- Patient portal for booking, viewing, editing notes, cancelling own appointments, and managing profile
- Doctor dashboard with live metrics, search, status filtering, detail inspection, and appointment workflow management

## Project Structure

```text
Poliklinik/
├── backend/       # Django REST API, authentication, models, and tests
└── frontend/      # React + Vite user interface, ESLint, and Vitest tests
```

## Local Setup

### Backend Setup

1. Navigate to the backend directory and activate the virtual environment:
   ```bash
   cd backend
   venv\Scripts\activate
   ```

2. Copy `.env.example` to `.env` and review configuration values:
   ```bash
   copy .env.example .env
   ```

3. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Apply migrations and start the Django development server:
   ```bash
   python manage.py migrate
   python manage.py runserver
   ```

5. Run backend tests:
   ```bash
   python manage.py test accounts appointments
   ```

### Frontend Setup

1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Copy `.env.example` to `.env`:
   ```bash
   copy .env.example .env
   ```

3. Install Node dependencies:
   ```bash
   npm install
   ```

4. Start the Vite development server:
   ```bash
   npm run dev
   ```

5. Lint, test, and build:
   ```bash
   npm run lint
   npm test
   npm run build
   ```

## Author
Fatih Omar
