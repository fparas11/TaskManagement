# Architecture

**Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms**

Layered client–server system with a REST API and a WebSocket channel. The server holds authoritative state for everything stored and broadcast to clients.

## Problem

Several users may edit the same shared list from different browsers. The system must authenticate users, enforce roles, apply updates safely under concurrency, log changes, and push accepted updates to subscribers.

## Overview

| Layer | Responsibility |
| --- | --- |
| **Frontend** | UI, local cache, REST + Socket.IO |
| **Backend** | Auth, validation, business rules, conflicts, events |
| **PostgreSQL** | Users, lists, tasks, members, change log |
| **Socket.IO** | List-scoped broadcasts after commit |

```text
+------------------------+         HTTPS (REST)         +------------------------------+
|  Frontend Client A     |  -------------------------->  |      Backend (Express 5)      |
|  (Web UI + local state)|  <--------------------------  |  API · authz · sync · conflict  |
+------------------------+         JSON                  +---------------+--------------+
          ^                                                              |
          | WebSocket                                                    | SQL
          v                                                              v
+------------------------+                               +------------------------------+
|  Frontend Client B     | <---- list-scoped events ----- |         PostgreSQL            |
+------------------------+                               +------------------------------+
```

## Components

### Frontend
- Login, lists, tasks, sharing UI.
- JWT on REST; authenticated Socket.IO handshake.
- Updates local state from API responses and server events.
- On reconnect: refresh lists and open list tasks.

### Backend
- REST endpoints for auth, lists, tasks, sharing, history.
- JWT issue/verify; bcrypt passwords; Zod validation.
- Authorization on every protected route and socket subscribe.
- Transactions where mutation + `change_logs` write belong together.
- Emit events only after successful commit.

### Database
- Tables: `users`, `lists`, `tasks`, `list_members`, `change_logs`.
- `version` on `lists` and `tasks` for optimistic concurrency.
- FK integrity; list delete preserves audit via tombstone + `ON DELETE SET NULL` on `change_logs.list_id`.

### Real-time
- Rooms: `list:<listId>`.
- Events e.g. `task.created`, `task.updated`, `task.deleted`, list/membership events.
- Subscribe only if user has list access.

## Main flows

**Login:** validate → hash check → JWT (15 min) → client sends `Authorization: Bearer`.

**Private list/task write:** auth → validate → authorize → persist → log → response (and event if shared/subscribed).

**Share list:** owner adds `list_members` row with role `collaborator`; logged; membership change event.

**Sync:** client PATCH with `version` → server commits or rejects → broadcast to room → other clients update.

**Conflict:** client `version` ≠ DB → `409 VERSION_CONFLICT`, `conflict_flag` log row, winning state already broadcast.

## Security

- Passwords: bcrypt cost 12; never store plaintext.
- JWT HS256 on REST and socket handshake; expired/invalid → 401.
- Roles from DB (`owner_id`, `list_members`), not from client hints.
- Owner-only: rename/delete list, manage members.
- Validate at API boundary; failed validation does not write.

**Trust boundaries:** browser and payloads are untrusted; only backend talks to PostgreSQL.

## Synchronization

- Client state is a cache; server commits define truth.
- Stale PATCH rejected (MVP policy); no automatic merge.
- Reconnect: re-auth, resubscribe, refetch snapshot + live events.

## Consistency

- DB commit order is the history of accepted changes.
- Clients may lag briefly; after events or refresh they should match the server.
- Multi-step writes (e.g. delete list + tombstone log) use transactions.

## Deployment (prototype)

Single machine is enough: static frontend, one Node process, one PostgreSQL instance, HTTPS/WSS in production. Secrets via environment variables.

## Implemented stack

| Piece | Choice |
| --- | --- |
| Frontend | Vanilla JS + Vite |
| Backend | Node.js + Express 5 |
| DB access | `pg`, `withTransaction` in `backend/src/db/pool.js` |
| Database | PostgreSQL (`backend/src/db/schema.js` bootstrap) |
| Real-time | Socket.IO |
| Auth | JWT 15 min, no refresh token |
| Validation | Zod |
| Tests | Vitest + Supertest |
| Load | Autocannon (`backend/perf/run-task-load.mjs`) |

React was considered early; the UI stayed framework-free so sync and conflict code stay easy to follow in the thesis.

## Trade-offs

- **Reject-stale-write** — simple to test and explain; losing client must refresh.
- **Short JWT** — easy deployment; no instant revocation without extra work.
- **Full JSON snapshots in logs** — good traceability; more storage than minimal diffs.
- **Single server** — fine for prototype; horizontal scaling not demonstrated.

## Risks

Real-time sync adds complexity; JWT revocation is limited; rich audit costs disk; strict server checks slow feature churn slightly — all acceptable for a diploma MVP with clear documentation.
