# TRIAGE — President University IT Helpdesk & Support Portal

TRIAGE is the centralized IT Service Management (ITSM) and Support Ticketing platform for **President University**. It handles campus IT support requests from intake to resolution with automated SLA tracking, self-service Knowledge Base deflection, campus service health monitoring, and incident root-cause governance.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide React, Vite
- **Backend:** Node.js 24, Express 4, TypeScript, JWT (`jsonwebtoken`), Swagger UI (`swagger-ui-express`)
- **Database:** Built-in SQLite (`node:sqlite`) in WAL mode with `PRAGMA foreign_keys = ON`
- **Testing & Quality:** Vitest, Supertest, strict TypeScript (`tsc --noEmit`)

---

## User Roles & Access Scopes

| Role | Access Scope |
| :--- | :--- |
| **Public Visitor** | Unauthenticated ticket status lookup via **Track an Existing Ticket by ID** (`GET /api/tickets/track`). |
| **Requester** (`requester`) | Self-registers with `@student.president.ac.id` or `@president.ac.id`. Submits tickets with Knowledge Base deflection, tracks personal requests, confirms resolution, reopens tickets, and submits CSAT ratings. |
| **IT Support Staff** (`staff`) | Accesses **My Support Workspace** (scoped to assigned tickets), **Ticket Queue & Kanban**, bulk triage, internal staff notes, public replies with canned responses, **Campus Directory**, **Service Status**, and **Knowledge Base**. |
| **IT Operations Admin** (`admin`) | Full access to **IT Operations Dashboard** (KPIs, SLA compliance, workload charts, CSV export, print report), **Campus Directory** (including role changes and password resets), **Service Status** (incident reporting and RCA/CAPA resolution), and **Knowledge Base** publishing. |

---

## Key Features

- **Authentication & Self-Service Password Reset:** JWT authentication, President University email domain validation on self-registration, and token-hashed single-use password reset (`15`-minute expiry) for all roles.
- **Automated SLA Governance:** Response and resolution deadlines (`Critical`: 1h/4h, `High`: 2h/12h, `Medium`: 4h/24h, `Low`: 8h/48h) with live `on_track`, `at_risk`, `breached`, and `met` states.
- **Triage Queue & Kanban Board:** List and drag-and-drop Kanban views, multi-filter search, self-assignment, and bulk status/assignee updates.
- **Knowledge Base Deflection:** Real-time article suggestions during ticket creation to resolve common issues before submission.
- **Campus Directory & Staff Capacity:** Requester profiles, ticket history, internal contact notes, workload metrics, and admin user controls.
- **Service Status & Incident RCA/CAPA:** Live health telemetry (`/api/health`), 5 core campus service monitors, and structured Root-Cause Analysis (RCA) & Corrective/Preventive Action (CAPA) incident logs.
- **Interactive API Docs:** OpenAPI specification served at `/api/openapi.json` and Swagger UI at `/api-docs`.

---

## Database Schema (`data/triage.db`)

Defined in `server/db/schema.ts` using safe `CREATE TABLE IF NOT EXISTS` and `CREATE UNIQUE INDEX IF NOT EXISTS` migrations:

- `users` — Accounts (`id`, `name`, `email` with `COLLATE NOCASE` unique index, `password_hash`, `role`, `department`, `campus_id`, `phone`, `specialization`, `notes`, `is_active`, `created_at`)
- `password_resets` — Single-use SHA-256 hashed reset tokens (`user_id`, `token_hash`, `expires_at`, `used_at`)
- `sla_policies` — Priority SLA response and resolution hour targets
- `campus_services` — Monitored campus IT services (`PresUniv Campus Wi-Fi`, `PUIS`, `eCampus (LMS)`, `PresUniv Account`, `Classrooms, Labs & Lecture Theatres`)
- `tickets` — Support tickets with SLA timestamps, status, priority, assignee, and CSAT fields
- `ticket_comments` — Public replies and internal staff notes (`is_internal`)
- `ticket_history` — Audit log of ticket mutations
- `canned_responses` — Reusable staff response templates
- `kb_articles` — Self-service Knowledge Base guides
- `incidents` — Service outage/degradation records with `rca_summary` and `capa_action`
- `notifications` — User alerts for replies, assignments, and critical tickets

---

## Core API Endpoints

- **Health & Docs:** `GET /api/health`, `GET /api/openapi.json`, `GET /api-docs`
- **Auth:** `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- **Tickets:** `GET /api/tickets`, `GET /api/tickets/track`, `GET /api/tickets/export/csv`, `POST /api/tickets`, `POST /api/tickets/bulk`, `GET /api/tickets/:id`, `PATCH /api/tickets/:id`, `POST /api/tickets/:id/comments`, `POST /api/tickets/:id/csat`, `POST /api/tickets/:id/confirm`, `POST /api/tickets/:id/reopen`, `GET /api/tickets/canned-responses`
- **Directory & Users:** `GET /api/crm/requesters`, `POST /api/crm/requesters`, `GET /api/crm/requesters/:id`, `PATCH /api/crm/requesters/:id`, `GET /api/crm/staff`, `PATCH /api/crm/users/:id/role`, `POST /api/crm/users/:id/reset-password`
- **Analytics:** `GET /api/analytics/overview`
- **Services & Incidents:** `GET /api/services`, `POST /api/services/:id/incidents`, `PATCH /api/services/incidents/:incidentId/status`, `PATCH /api/services/incidents/:incidentId/resolve`
- **Knowledge Base:** `GET /api/kb`, `POST /api/kb`, `POST /api/kb/:id/helpful`
- **Notifications:** `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`

---

## Local Setup & Scripts

### Prerequisites
- Node.js 24+
- npm 10+

### Install & Run Development Mode

```bash
npm install
npm run dev
```

- **Frontend:** `http://localhost:5173`
- **Backend API & Swagger Docs:** `http://localhost:3000/api-docs`
- **Health Check:** `http://localhost:3000/api/health`

### Package Scripts

| Script | Command | Description |
| :--- | :--- | :--- |
| `npm run dev` | `concurrently ...` | Run Express API (`tsx watch`) and Vite client concurrently |
| `npm run dev:server` | `tsx watch server/index.ts` | Run Express API in watch mode |
| `npm run dev:client` | `vite` | Run Vite development server |
| `npm run build` | `npm run build:client && npm run build:server` | Build client (`dist/`) and server (`dist-server/`) |
| `npm run build:client` | `vite build` | Build production frontend bundle |
| `npm run build:server` | `tsc -p tsconfig.server.json` | Compile TypeScript backend |
| `npm start` | `node dist-server/index.js` | Start production server |
| `npm run lint` | `tsc --noEmit && tsc -p tsconfig.server.json --noEmit` | Run strict TypeScript type-checking |
| `npm test` | `vitest run` | Run Vitest + Supertest suite |
| `npm run seed` | `tsx server/db/seed-cli.ts` | Initialize database schema and default seed data |

---

## Environment Variables

Configure via `.env` (see `.env.example`):

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | HTTP server port (bound to `0.0.0.0`) |
| `NODE_ENV` | `development` | Runtime mode (`development` or `production`) |
| `JWT_SECRET` | — | Secret key for signing JWT tokens (must be set to a strong secret in production) |
| `DB_PATH` | `./data/triage.db` | SQLite database file path |

---

## Deployment (Docker & Railway)

### Production Build

```bash
npm run build
npm start
```

### Docker Compose

```bash
docker compose up --build
```

The `Dockerfile` uses a multi-stage Node 24 Alpine build, compiles `dist/` and `dist-server/`, exposes port `3000`, and configures a `/api/health` container healthcheck. The Express server binds explicitly to `0.0.0.0` on `Number(process.env.PORT) || 3000` for compatibility with Railway and container platforms.
