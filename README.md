# Task management system (thesis prototype)

**Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms**

Node.js backend, PostgreSQL, Socket.IO, and a vanilla JavaScript (Vite) web client. The server holds authoritative state; clients sync over REST and WebSocket.

## Documentation

| File | Contents |
| --- | --- |
| `requirements.md` | Scope, MVP, functional/non-functional requirements |
| `architecture.md` | Components, security, sync, deployment |
| `data_model.md` | Entities, constraints, versioning |
| `use_cases.md` | Main user and system flows |
| `reference docs/perf_results.md` | Load-test results |
| `reference docs/thesis_schedule.md` | Indicative thesis timeline |
| `final deliverable report.md` | Diploma documentation draft |

## Project layout

- `backend/` — Express 5 API, PostgreSQL, Socket.IO
- `frontend/` — login, lists, tasks, sharing UI
- `postman/` — API collection for manual testing
- `diagrams/` — architecture figures (`system.svg`, `system-architecture.mmd`)

## Run locally

**Prerequisites:** Node.js 20+, npm, Docker with `docker compose`.

### Backend

```bash
cd backend
cp .env.example .env   # set JWT_SECRET
docker compose up -d
npm install
npm run start
```

Listens on `http://localhost:4000`. Schema is created on startup.

Default `.env`:

```env
PORT=4000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/task_system
JWT_SECRET=replace-with-strong-random-secret
JWT_EXPIRES_IN=15m
CORS_ORIGIN=http://localhost:5173
```

### Frontend

```bash
cd frontend
npm install
npm run start
```

Opens at `http://localhost:5173`.

### Quick check

1. Register or log in at the web UI.
2. Create a list and a task; watch the connection indicator when the backend is running.
3. Optional: `curl.exe http://localhost:4000/health` → `status: "ok"`.

### Tests

```bash
cd backend
npm test          # needs PostgreSQL; optional TEST_DATABASE_URL
npm run perf      # load test; record in reference docs/perf_results.md
```

### Postman

Import `postman/TaskSystemBackend.postman_collection.json`, set `baseUrl` to `http://localhost:4000`. Run Health → Auth → Lists → Tasks → History → Sharing.

### Stop

`Ctrl+C` in backend and frontend terminals, then `docker compose down` in `backend/`.

## Troubleshooting

- **`ECONNREFUSED 5432`** — start Postgres: `docker compose up -d` in `backend/`.
- **Frontend cannot reach API** — backend on port 4000; `CORS_ORIGIN` includes `http://localhost:5173`.
- **Port in use** — `npm run start -- --port 5174` in `frontend/`.

**WSL + Docker Desktop:** if `docker compose` fails with `docker-credential-desktop.exe` missing, remove `credsStore` / `credHelpers` from `~/.docker/config.json` in WSL and retry.
