# TRIAGE — President University IT Helpdesk & Support Portal

TRIAGE is the centralized IT Service Management (ITSM) and Support Ticketing platform for **President University**. It manages student, faculty, and staff IT support requests from intake to resolution with automated SLA tracking, self-service Knowledge Base deflection, campus service health monitoring, and incident root-cause governance.

---

## Key Features

- **Role-Based Access Control (RBAC)**: Scoped portals for Requesters (students & faculty), IT Support Specialists, and IT Operations Administrators.
- **Automated SLA Governance**: Dynamic response and resolution targets across `Critical`, `High`, `Medium`, and `Low` priority tiers with real-time countdown indicators.
- **Triage Queue & Kanban Board**: Tabular ticket queue and drag-and-drop Kanban board with filtering and bulk triage actions.
- **Knowledge Base Deflection**: Contextual article suggestions during ticket creation to resolve common campus IT issues immediately.
- **Campus Directory**: Unified requester profiles, ticket histories, internal contact notes, and IT staff capacity overview.
- **Service Status & Incident RCA/CAPA**: Real-time uptime monitoring for core campus infrastructure paired with structured Root-Cause Analysis (RCA) and Corrective & Preventive Action (CAPA) incident resolution.
- **Public Ticket Tracker**: Unauthenticated ticket lookup by Ticket ID and registered campus email.
- **OpenAPI & Health Telemetry**: Interactive API documentation at `/api-docs` and system diagnostics at `/api/health`.

---

## Architecture & Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS, Lucide Icons, Vite
- **Backend**: Node.js, Express, TypeScript, JWT Authentication, Swagger UI
- **Database**: Native SQLite (`node:sqlite`) in WAL mode with automated schema initialization
- **Testing & Quality**: Vitest, Supertest, strict TypeScript checking

---

## Local Setup

### Prerequisites
- Node.js 22+
- npm 10+

### Installation & Development

```bash
npm install
npm run dev
```

- **Web Portal**: `http://localhost:5173`
- **API Health Check**: `http://localhost:3000/api/health`
- **API Documentation**: `http://localhost:3000/api-docs`

---

## Available Scripts

| Script | Purpose |
| :--- | :--- |
| `npm run dev` | Start both the Express API server and Vite frontend in watch mode |
| `npm run dev:server` | Start only the Express API server with hot reload |
| `npm run dev:client` | Start only the Vite frontend development server |
| `npm run build` | Build production frontend (`dist/`) and server (`dist-server/`) |
| `npm run build:client` | Build only the Vite frontend bundle |
| `npm run build:server` | Compile TypeScript backend to `dist-server/` |
| `npm start` | Run the compiled production server |
| `npm run lint` | Run strict TypeScript type-checking across client and server |
| `npm test` | Run the automated Vitest + Supertest suite |
| `npm run seed` | Initialize or reset the local SQLite database |

---

## Build & Deployment

### Production Server

```bash
npm run build
npm start
```

### Docker

```bash
docker compose up --build
```

---

## Environment Variables

Configure via `.env` (see `.env.example`):

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | HTTP server port |
| `NODE_ENV` | `development` | Runtime environment (`development` or `production`) |
| `JWT_SECRET` | — | Secret key used to sign JWT session tokens (set a strong value in production) |
| `DB_PATH` | `./data/triage.db` | Path to the SQLite database file |

---

## User Access & Onboarding

- **Students & Lecturers**: Self-register via the **Create Account** tab on the sign-in page using an official `@student.president.ac.id` or `@president.ac.id` email address.
- **IT Support & Operations**: Pre-provisioned internal IT accounts sign in directly via the standard **Campus Email** and **Password** form.
- **Public Visitors**: Can track an existing ticket without signing in using **Track an Existing Ticket by ID**.
