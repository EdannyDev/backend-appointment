# 🚀 Lockstep – Backend API

A RESTful API built with **Node.js** and **Express**, designed to handle service scheduling with strict availability validation, overlap prevention and role-based access control. Consumed by the [Lockstep Frontend](https://github.com/EdannyDev/frontend-appointment).

## 📌 Overview

Lockstep Backend is a RESTful API designed to handle service scheduling with strict availability validation and overlap prevention.

It enforces business-hour constraints, relational data integrity and secure role-based access control. Two deliberate engineering decisions worth calling out: **MySQL named locks** are used to prevent race conditions when two clients try to book the same slot at the same time, and appointment status changes are handled through an explicit **state machine** rather than free-form updates, so an appointment can't move into an invalid status.

## 🏗 Architecture

The application follows a layered structure:

- **Routes** → Define API endpoints
- **Controllers** → Handle request/response and delegate to services
- **Services** → Business logic, validation and database access
- **Middlewares** → Authentication & role validation

The architecture ensures separation of concerns and consistent rule enforcement before data persistence.

## 🔐 Authentication & Security

- Password hashing using `bcryptjs`
- JWT-based authentication
- Secure session handling via HttpOnly cookies
- Role-based authorization middleware
- HTTP security headers via `helmet`
- Rate limiting via `express-rate-limit` to mitigate brute-force/abuse
- `trust proxy` correctly configured for accurate client IPs behind a reverse proxy
- Environment-based configuration using `dotenv`

## 👥 Role-Based Access Control (RBAC)

**Admin**
- Manage services
- Configure business hours
- Block specific dates
- View and manage all appointments

**Client**
- Register & authenticate
- Book appointments
- Reschedule appointments
- Cancel appointments
- View booking history

Access restrictions are enforced through middleware validation.

## 📧 Email Notifications

Transactional emails (e.g. appointment confirmations and admin notifications) are sent via [Resend](https://resend.com). Configure `RESEND_API_KEY`, `RESEND_FROM` and `ADMIN_EMAIL` to enable this feature.

## 📦 Core Modules

- Authentication System
- Service Management
- Scheduling Engine
- Business Hours Configuration
- Blocked Days Management
- Appointment Status Management (state machine)

## 🛠 Tech Stack

| Category           | Technologies |
|----------------------|--------------|
| Runtime / Framework   | Node.js, Express 5 |
| Database              | MySQL (`mysql2`) |
| Auth                  | JWT, `bcryptjs`, `cookie-parser` |
| Security               | `helmet`, `express-rate-limit`, CORS |
| Email                  | Resend |
| Configuration           | `dotenv` |
| Testing                 | Node.js native test runner (`node --test`) |

## ⚙️ Getting Started

### Prerequisites

- Node.js 24.22.1 or newer (24.x LTS, pinned in `.node-version`)
- A running MySQL instance

### Installation

```bash
git clone https://github.com/EdannyDev/backend-appointment.git
cd backend-appointment
npm install
```

### Environment Variables

Copy `.env.example` to `.env` and fill in your own values:

```bash
cp .env.example .env
```

| Variable            | Description                                             | Example                        |
|----------------------|-----------------------------------------------------------|----------------------------------|
| `PORT`              | Port the server listens on                                | `5000`                          |
| `DB_HOST`           | MySQL host                                                 | `localhost`                     |
| `DB_PORT`           | MySQL port (required in production)                       | `3306`                          |
| `DB_USER`           | MySQL user                                                 | `root`                          |
| `DB_PASSWORD`       | MySQL password                                             | *(empty for local dev)*         |
| `DB_SSL`            | Data encryption for the database                           | *(false for local dev)*         |
| `DB_NAME`           | MySQL database name                                        | `appointmentsDB`                |
| `JWT_SECRET`        | Secret key used to sign JWT tokens                         | `your_jwt_secret_key`           |
| `JWT_EXPIRES_IN`    | JWT expiration window                                      | `1d`                             |
| `CLIENT_URL`        | Frontend origin (used for CORS & cookie settings)          | `http://localhost:3000`         |
| `RESEND_API_KEY`    | API key for the Resend email service                       | `your_resend_api_key`           |
| `RESEND_FROM`       | Verified sender address used for outgoing emails           | `onboarding@resend.dev`         |
| `ADMIN_EMAIL`       | Address that receives admin-facing notifications           | `admin@example.com`             |

### Running the Server

```bash
node server.js
```

The API will be available at `http://localhost:5000`.

## 🔒 Concurrency Check

Two clients booking at the same time are handled with a MySQL named lock on the date: the first request takes the lock, the second waits its turn and then re-validates whether the slot is still free.

`scripts/testRaceCondition.js` is a manual check against a running instance (development database only). It logs in with a test client (`CLIENT_EMAIL`, `CLIENT_PASSWORD`) and fires two simultaneous bookings for a given date and start times (service A: 45 min, service B: 30 min; these durations must match the database). It reports whether the outcome is correct: exactly one booking when the time ranges overlap, both when they do not. Use a different future business day for each run, since bookings from earlier runs on the same date interfere.

Verified in three scenarios: two with overlap and a no-overlap control.

| Scenario | Start A / Start B | Expected | Result |
|---|---|---|---|
| No overlap (control) | 10:00 / 11:00 | Both created | ✔ |
| Partial overlap | 10:00 / 10:30 | One created, one rejected (409) | ✔ |
| Same start time | 10:00 / 10:00 | One created, one rejected (409) | ✔ |

```bash
npm run test:race -- 2026-12-18 10:00 10:30
```

## ⚠️ Known Limitations

- The lock is taken per full date, not per time slot. It is enough for a small business, but with high daily volume appointments that do not compete would still wait for each other.
- Not multi-tenant.
- The first admin is promoted manually in the database.

## 🌐 Deployment

The API is deployed on [Render](https://render.com) (free tier), with [TiDB Cloud](https://tidbcloud.com) MySQL (free tier) as the managed database.

### Cold Starts & Health Checks

Render's free tier spins the service down after periods of inactivity, so the first request after idle time is delayed (cold start). A `/health` endpoint checks both server and DB connectivity, and is pinged periodically by [UptimeRobot](https://uptimerobot.com) and [cron-job.org](https://cron-job.org) to keep the instance warm and reduce cold-start impact.

## 📜 Available Scripts

| Script         | Description                          |
|-----------------|----------------------------------------|
| `npm start`     | Starts the server                      |
| `npm test`      | Runs the unit test suite               |
| `npm run test:race -- <date> <startA> <startB>` | Runs the booking concurrency check (set `CLIENT_EMAIL` and `CLIENT_PASSWORD` first) |

## 🧪 Testing

The project includes unit tests covering availability calculation and booking validation, run with Node's native test runner:

```bash
npm test
```

These tests mock the database, so they do not exercise the lock: concurrency is covered by the manual script above.

---

Frontend: [frontend-appointment](https://github.com/EdannyDev/frontend-appointment) · Author: [@EdannyDev](https://github.com/EdannyDev)