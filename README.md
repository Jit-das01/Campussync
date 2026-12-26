# CampusSync

Event registration for a college campus. Students browse events, register and get a QR ticket; organizers create events and check people in.

**Stack:** React 19 + Vite (frontend), Node.js + Express 5 (API), PostgreSQL, JWT auth.

```
Campussync/
  frontend/   React app (deployed to Vercel)
  backend/    Express API (deployed to Render)
```

## Roles

| Role | Can do |
|---|---|
| student | Browse events, register, view and cancel their own tickets |
| organizer | Everything a student can, plus create events, delete their own events and check attendees in |
| admin | Everything, on every event |

Anyone can sign up as a student. Organizers sign up with an invite code (`ORGANIZER_CODE` on the server). Admins are promoted from the command line: `npm run set-role -- <roll_no> admin`.

## Run it locally

You need Node 20 or newer and a PostgreSQL database.

```bash
# API
cd backend
cp .env.example .env        # set DATABASE_URL and JWT_SECRET; DATABASE_SSL=false for local Postgres
npm install
npm run init-db             # creates the tables
npm run dev                 # http://localhost:5000

# Frontend (second terminal)
cd frontend
cp .env.example .env        # VITE_API_URL=http://localhost:5000
npm install
npm run dev                 # http://localhost:5173
```

## Configuration (backend/.env)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `JWT_SECRET` | Secret used to sign login tokens. The server won't start without it |
| `PORT` | Port to listen on (default 5000) |
| `DATABASE_SSL` | `false` for a local database without SSL (default: SSL on) |
| `CORS_ORIGIN` | Comma-separated allowed browser origins (default: all) |
| `ORGANIZER_CODE` | Invite code for organizer sign-up. Empty means organizer sign-up is closed |

## Data model

```mermaid
erDiagram
  users ||--o{ events : organizes
  users ||--o{ registrations : makes
  events ||--o{ registrations : has
  users { int id PK  string roll_no UK  string email UK  string role }
  events { int id PK  date date  int capacity  int seats_left  int organizer_id FK }
  registrations { int id PK  int user_id FK  int event_id FK  string status }
```

A user can register for an event once (`UNIQUE(user_id, event_id)`). `status` is `registered` until an organizer checks the person in (`attended`).

## API

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | none | Checks the API and database |
| POST | `/api/auth/register` | none | Create an account (`role`: student or organizer + `organizer_code`) |
| POST | `/api/auth/login` | none | Returns a JWT and the user |
| GET | `/api/events` | none | All events, soonest first |
| GET | `/api/events/:id` | none | One event |
| POST | `/api/events` | organizer, admin | Create an event |
| DELETE | `/api/events/:id` | owner organizer, admin | Delete an event and its registrations |
| POST | `/api/registrations` | any user | Register for `event_id` and receive a QR code |
| GET | `/api/registrations/mine` | any user | The caller's tickets |
| PATCH | `/api/registrations/:id/attend` | event organizer, admin | Check someone in |
| DELETE | `/api/registrations/:id` | ticket owner | Cancel and release the seat |

Errors are JSON `{ "message": "..." }` with a meaningful status (400 invalid input, 401 not logged in, 403 not allowed, 404 not found, 409 duplicate).

## Tests

```bash
cd backend
npm test                                    # unit tests only
TEST_DATABASE_URL=postgres://user:pass@localhost:5432/campussync_test npm test   # plus API tests
```

The API tests run against a real database and cover role checks, registration limits, cancellation and a concurrency test where five people race for the last seat. CI runs everything on every push (`.github/workflows/ci.yml`).
