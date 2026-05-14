# Project Documentation Map

## Thesis Project
**Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms**

## Purpose
This repository contains both:
- implementation materials for the application,
- documentation materials for the thesis.

To avoid document sprawl, only a small set of files should be treated as canonical working documentation.

## Canonical Documents
These are the primary documents that should stay up to date and be used as the default context for future LLM-assisted work.

### `requirements.md`
Primary source of truth for:
- project scope,
- MVP definition,
- functional requirements,
- non-functional requirements,
- success criteria,
- implementation priorities.

### `architecture.md`
Primary source of truth for:
- system structure,
- component responsibilities,
- security architecture,
- synchronization flow,
- deployment assumptions,
- architectural trade-offs.

### `data_model.md`
Primary source of truth for:
- entities,
- relationships,
- constraints,
- indexing assumptions,
- versioning and audit fields,
- data integrity rules.

### `use_cases.md`
Supporting source of truth for:
- actor behavior,
- workflow scenarios,
- role-dependent behavior,
- synchronization and conflict scenarios described from a usage perspective.

Use this file when working on behavior-heavy features or thesis report sections based on scenarios.

## Default Context Packs

### For Coding
Use:
- `requirements.md`
- `architecture.md`
- `data_model.md`

### For Workflow-Heavy Features
Use:
- `requirements.md`
- `architecture.md`
- `data_model.md`
- `use_cases.md`

### For Thesis Writing
Use the relevant chapter draft plus whichever of the canonical documents is needed.

### For Planning
Use:
- `thesis_schedule.md`

Do not use planning documents as normal coding context.

## Supporting / Archived Documents
The following files exist mainly as drafting history or reference material:
- `thesis_requirements.md`
- `thesis_project_spec.md`
- `thesis_schedule.md`

These should not be the default context for new coding chats unless a task specifically needs them.

## Recommended Working Rule
If a decision is made, update the canonical document that owns that topic instead of duplicating the same decision across multiple files.

Ownership rule:
- scope and requirements -> `requirements.md`
- structure and flows -> `architecture.md`
- entities and constraints -> `data_model.md`
- scenarios and user interactions -> `use_cases.md`

## Current Documentation Strategy
The documentation set is intentionally split into:
- a small canonical set for implementation,
- a small supporting set for thesis/report needs.

This keeps the project usable for both human readers and LLM-based development without creating unnecessary duplication.

## Implementation Baseline

- `backend/` contains a runnable Node.js + PostgreSQL + Socket.IO MVP backend baseline.
- `frontend/` contains the initial frontend scaffold modules.

## Run The Project

These instructions run the current MVP baseline locally:

- backend: `Node.js + Express + PostgreSQL + Socket.IO`
- frontend: `Vite` dev server

### 1) Prerequisites

Install:

- Node.js `20+` and npm
- Docker with Docker Compose plugin (`docker compose`)

Check:

```bash
node -v
npm -v
docker --version
docker compose version
```

### 2) Configure backend environment

From project root:

```bash
cd backend
cp .env.example .env
```

Default `.env` values:

```env
PORT=4000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/task_system
JWT_SECRET=replace-with-strong-random-secret
JWT_EXPIRES_IN=15m
CORS_ORIGIN=http://localhost:5173
```

Update `JWT_SECRET` before normal development/testing.

### 3) Start PostgreSQL

From `backend/`:

```bash
docker compose up -d
```

This starts a local PostgreSQL container on port `5432`.

### 4) Install dependencies

Backend:

```bash
cd backend
npm install
```

Frontend:

```bash
cd ../frontend
npm install
```

### 5) Run backend

In terminal A:

```bash
cd backend
npm run start
```

Expected:

- backend listens on `http://localhost:4000`
- schema is created automatically on startup

### 6) Run frontend

In terminal B:

```bash
cd frontend
npm run start
```

Expected:

- Vite runs at `http://localhost:5173`

### 7) Verify services

- Open `http://localhost:5173`
- Click the health-check button in the frontend baseline page
- Confirm backend health endpoint returns:
  - `status: "ok"`
  - `backendSourceOfTruth: true`

You can also verify directly:

```bash
curl http://localhost:4000/health
```

### 8) Test backend APIs with Postman

A ready collection is included:

- `postman/TaskSystemBackend.postman_collection.json`

Import in Postman:

1. Open Postman -> `Import`
2. Select `postman/TaskSystemBackend.postman_collection.json`
3. Use collection variable `baseUrl` = `http://localhost:4000`

Recommended run order inside the collection:

1. `Health` -> `GET /health`
2. `Auth` -> `POST /api/auth/register` (or `POST /api/auth/login`)
3. `Lists` -> create and query list
4. `Tasks` -> create/update/delete task
5. `History` -> read list history
6. `Sharing` -> member management routes (owner token required)

Collection notes:

- test scripts automatically save `token`, `listId`, `taskId`, and version variables from responses
- sharing tests require a second pre-registered user email in `memberEmail`
- for member role/remove routes, set `memberUserId` manually to the collaborator user ID

### 9) Stop services

Stop frontend and backend:

- in each terminal press `Ctrl + C`

Stop database:

```bash
cd backend
docker compose down
```

## WSL Notes

If you run commands from WSL but Docker is using Windows integration:

- ports may be opened by Windows-side processes
- use `Ctrl + C` in the terminal that started the service first

If `docker compose` fails with:

- `docker-credential-desktop.exe: executable file not found in $PATH`

then remove `credsStore` / `credHelpers` entries from `~/.docker/config.json` in WSL, then retry `docker compose up -d`.

## Common Troubleshooting

- **Backend fails with `ECONNREFUSED 5432`**
  - PostgreSQL is not running; start with `docker compose up -d` in `backend/`.
- **Frontend starts but backend check fails**
  - ensure backend is running on `4000`
  - ensure `.env` `CORS_ORIGIN` includes `http://localhost:5173`
- **Port already in use**
  - stop the existing process or run frontend on another port:
    - `npm run start -- --port 5174`
