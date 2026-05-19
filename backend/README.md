# Backend

Express 5 + PostgreSQL + Socket.IO. Specs: `requirements.md`, `architecture.md`, `data_model.md`.

## Features

- Auth: register, login, JWT (`/api/auth/*`)
- Lists and tasks with optimistic `version` (stale PATCH → 409)
- Sharing: owner manages `list_members`
- History: `GET /api/history/lists/:listId`
- Real-time: Socket.IO, JWT handshake, rooms `list:<listId>`

**Decisions:** reject-stale-write conflicts; bcrypt (cost 12); JWT 15 min, no refresh token; owner-only list rename and membership changes.

## Run

```bash
cp .env.example .env
docker compose up -d
npm install
npm run start    # or npm run dev
```

Schema is created on startup if missing.

## Tests

```bash
npm test
```

Needs PostgreSQL. Set `TEST_DATABASE_URL` for a separate test DB (else uses `DATABASE_URL`). Tables are truncated between tests.

```bash
npm run perf
```

30 s mixed POST/PATCH load test; log results in `reference docs/perf_results.md`.

## Routes

`POST/GET` auth, `GET/POST/PATCH/DELETE` lists and tasks, sharing under `/api/sharing/lists/:listId/members`, history, `GET /health`.
