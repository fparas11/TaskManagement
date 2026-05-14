# Backend Runnable Baseline

This backend now runs as an MVP baseline aligned with:

- `requirements.md`
- `architecture.md`
- `data_model.md`

## Implemented baseline capabilities

- Registration, login, and authenticated identity endpoint.
- Protected list CRUD with owner authorization checks.
- Protected task CRUD with optimistic concurrency (`version`) stale-write rejection.
- Sharing endpoints with owner-only membership management.
- List-scoped history retrieval with authorization checks.
- Socket.IO real-time channel with JWT auth and list-scoped subscriptions.
- PostgreSQL schema bootstrap on startup and transactional writes for core mutations + `ChangeLog`.

## Deliberate MVP decisions

- Conflict policy: reject stale writes (deterministic, defensible for thesis MVP).
- List metadata and membership management are owner-only.
- Frontend remains a separate lightweight scaffold; backend is the authoritative source of truth.

## Run locally

1. Copy `.env.example` to `.env` and adjust values.
2. Ensure PostgreSQL is running and database exists (`task_system` by default).
   - quick option: `docker compose up -d` in `backend/`
3. Install dependencies:
   - `npm install`
4. Start backend:
   - `npm run start`
   - or `npm run dev`

On startup, schema is created automatically if missing.

## Tests and performance

- `npm test` runs the automated API/sync test suite via vitest + supertest.
  - Tests require PostgreSQL; set `TEST_DATABASE_URL` to point at a dedicated test database (falls back to `DATABASE_URL`). Tests truncate all five tables between each test.
- `npm run perf` runs a 30-second autocannon-based mixed workload against `POST /api/tasks/list/:listId` and `PATCH /api/tasks/:taskId` and prints aggregated latency/throughput; see `backend/perf/run-task-load.mjs`. Record results into `reference docs/perf_results.md`.

## API baseline routes

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/lists`
- `POST /api/lists`
- `PATCH /api/lists/:listId`
- `DELETE /api/lists/:listId`
- `GET /api/tasks/list/:listId`
- `POST /api/tasks/list/:listId`
- `PATCH /api/tasks/:taskId`
- `DELETE /api/tasks/:taskId`
- `GET /api/sharing/lists/:listId/members`
- `POST /api/sharing/lists/:listId/members`
- `PATCH /api/sharing/lists/:listId/members/:userId`
- `DELETE /api/sharing/lists/:listId/members/:userId`
- `GET /api/history/lists/:listId`
- `GET /health`
