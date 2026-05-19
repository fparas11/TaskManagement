# Diploma project documentation

**Field of study:** Computer Science (part-time)  
**Language:** English  
**Document type:** Project documentation (*Dokumentacja do projektu dyplomowego*)

**Title:** Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms

---

## 1. Basic information

### 1.1 Goal

I built a small multi-user web application where several people can work on the same task list at once. The interesting part is not the checklist itself but the engineering: the server decides who may change what, keeps the database consistent when two people edit the same task, logs changes, and pushes updates to other browsers over WebSocket.

In one sentence: *how do you keep shared state correct and secure when clients are out of sync and editing at the same time?*

### 1.2 What the system does

- Users register and log in (JWT, bcrypt).
- They create private lists or share a list with another user as **owner** or **collaborator**.
- Tasks are created and edited through a simple web UI; the backend stores everything in **PostgreSQL**.
- When something is saved, **Socket.IO** notifies other clients subscribed to that list.
- If two people submit conflicting updates, the server **rejects the stale one** (`409 VERSION_CONFLICT`) and records that in `change_logs`.

The stack: **vanilla JavaScript + Vite** on the client, **Node.js + Express 5** on the server, **raw `pg`** (no ORM), **Zod** for request validation. I skipped React on purpose so the sync and conflict code stays easy to show in the thesis.

Verification: **33 automated API tests** (Vitest + Supertest) and one **load run** (~7k requests in 30 s) documented in `reference docs/perf_results.md`.

### 1.3 Comparison with existing tools

Commercial apps (Trello, Todoist, Notion, etc.) solve collaboration well for end users, but you cannot inspect their sync or permission models. For a computer science thesis I needed something I could explain line by line.

| Product | Why it is a weak fit as *my* implementation |
| --- | --- |
| Trello / Todoist | Closed; no access to conflict or auth internals |
| Google Tasks / To Do | Little real multi-user editing or audit trail |
| Notion | Too large; permissions and sync are opaque |
| Open-source boards (Vikunja, etc.) | Useful references, but rarely document versioned conflicts and audit the way I needed |

My prototype is smaller and uglier than those products, but it exposes **JWT auth, role checks on every route, versioned tasks, append-only logs, and testable 409 conflicts** — which matches the thesis topic.

### 1.4 Technologies used

| Technology | Use |
| --- | --- |
| JavaScript (ES modules) | Frontend and backend |
| Node.js 20+, Express 5 | HTTP API |
| PostgreSQL | Storage |
| Socket.IO | Real-time events |
| Vite | Frontend dev/build |
| JWT (HS256), bcrypt, Zod | Auth, passwords, validation |
| Vitest, Supertest, Autocannon | Tests and load check |
| Docker Compose | Local database |
| Markdown | Specs and this report |

```text
Browser (Vite)  --REST+JWT-->  Express API  --SQL-->  PostgreSQL
      \------ Socket.IO (rooms per list) ----------/
```

**Why these choices:** Express keeps the request pipeline obvious for the thesis (auth → validate → authorize → handler). PostgreSQL gives foreign keys for sharing. Socket.IO rooms map cleanly to `list:<id>`. I avoided an ORM so schema and transactions stay visible in the report.

---

## 2. Implementation highlights

More detail lives in `architecture.md`, `data_model.md`, and `use_cases.md`. Below is what matters for the diploma text.

### 2.1 Authentication

Registration stores `password_hash` (bcrypt, cost 12). Login returns a **15-minute JWT**. Protected routes and the socket handshake both verify the same token. Wrong password → 401 without saying whether the email exists.

### 2.2 Sharing and roles

Each list has an `owner_id`. Sharing inserts into `list_members` with role `collaborator`. The backend resolves access on **every** list, task, history, and subscribe call — the UI only hides buttons; it does not grant rights.

| Action | Owner | Collaborator |
| --- | --- | --- |
| View / edit tasks | Yes | Yes |
| Manage members | Yes | No |
| Rename / delete list | Yes | No |

Tests in `backend/tests/sharing.test.js` and `lists.test.js` cover 403 cases.

### 2.3 Conflicts

Tasks and lists have a `version` field. The client sends the version it last saw; if the database has moved on, the server responds with **409** and logs `conflict_flag = true`. Under load, about half of concurrent PATCHes returned 409 — that is expected, not a failure (see perf results).

I chose rejection over automatic merge because it is deterministic and easy to demonstrate. The downside is that the “losing” user must refresh and try again.

### 2.4 Real-time sync

After a successful write the server emits e.g. `task.updated` to room `list:<listId>`. The frontend applies events in `applyServerTaskEvent`. On reconnect, `bootstrapApp.js` refetches lists and the open list’s tasks before listening again.

### 2.5 Change history

Table `change_logs` is append-only with JSONB before/after snapshots. API: `GET /api/history/lists/:listId`. The web UI does not show history yet; I verified it via tests and Postman. Deleting a list writes a tombstone row first so audit rows are not silently lost.

### 2.6 Tests and load

- `npm test` — auth, lists, tasks, sharing, socket delivery and auth failures.
- `npm run perf` — mixed POST/PATCH on a shared list; ~236 req/s, p95 ~86 ms, zero transport errors on my machine (see `reference docs/perf_results.md`).

Postman collection: `postman/TaskSystemBackend.postman_collection.json`.

---

## 3. Screenshots and extras

*Add figures when preparing the PDF.*

Suggested captures: login screen, list dashboard, task view with connection indicator, members panel, two-browser conflict demo, terminal output of `npm test` or `npm run perf`.

Repository docs: `requirements.md`, `architecture.md`, `data_model.md`, `use_cases.md`, `diagrams/system.svg`.

---

## 4. Conclusions

### What worked

The prototype runs locally end to end. Auth, sharing, sync, conflicts, and logging behave as designed and are backed by tests. The topic (distributed state + security) is visible in the code, not only in diagrams.

### What is missing or thin

- No history screen in the UI (API only).
- No refresh tokens; sessions expire after 15 minutes.
- Single server, no production deployment demo.
- No offline mode or notifications (left as optional scope).

### Possible next steps

1. History timeline in the frontend.  
2. Refresh tokens or server-side session revocation.  
3. Deploy behind HTTPS with a managed database.  
4. Notifications on shared list changes.  
5. Offline queue (much more work).

### Load test note

Many `409` responses under intentional contention show that versioning is actually checked. Throughput and latency on my PC were stable enough for a prototype; numbers are in `reference docs/perf_results.md`.

---

## 5. Bibliography

1. Fielding, R. T. — REST dissertation, 2000.  
2. RFC 7519 — JSON Web Token.  
3. OWASP — Password Storage Cheat Sheet.  
4. PostgreSQL documentation — concurrency, JSONB, foreign keys.  
5. Socket.IO documentation — rooms and authentication.  
6. Kleppmann, M. — *Designing Data-Intensive Applications* (replication and consistency).  
7. Express 5 and Node.js documentation.  
8. Vitest / Supertest documentation.

**Project files:** `requirements.md`, `architecture.md`, `data_model.md`, `use_cases.md`.

---

*Adjust section length to your faculty template before printing (often ~4 pages overview, ~3–5 implementation, ~1 conclusions, optional screenshots).*
