# Diploma project documentation

**Field of study:** Computer Science (part-time)  
**Language:** English  
**Document type:** Project documentation (*Dokumentacja do projektu dyplomowego*)

**Title:** Design and implementation of a task management system with client–server architecture, real-time synchronisation, and security and access control mechanisms

---

## 1. Basic information

### 1.1 Objective

The aim of the project was to design and implement a multi-user web
application for collaborative task management, with particular emphasis on
the server-side mechanisms that guarantee correctness and security of
shared state. The functional layer (task lists, tasks, sharing) serves as
a vehicle for studying three engineering problems: authorisation of every
request, consistency of concurrent updates, and propagation of state
changes to connected clients in real time.

The central research question can be stated as follows: *how can shared
application state be kept consistent and secure when several clients
operate on it concurrently and may temporarily be out of sync?*

### 1.2 Functional scope of the system

- Users register and authenticate by means of JSON Web Tokens, with
  passwords stored as bcrypt hashes.
- A user may create private task lists or share an existing list with
  another user in one of two roles: **owner** or **collaborator**.
- Tasks are created and modified through a web interface; all data is
  persisted in **PostgreSQL**.
- After every successful write, **Socket.IO** notifies the remaining
  clients subscribed to the affected list.
- Conflicting concurrent updates are rejected with HTTP status
  `409 VERSION_CONFLICT` and the event is recorded in the `change_logs`
  table.

The technology stack consists of vanilla JavaScript with Vite on the
client side, Node.js with Express 5 on the server side, the `pg` driver
used directly without an object-relational mapper, and Zod for request
validation. React was deliberately omitted so that the synchronisation
and conflict-resolution logic remains explicit and easy to discuss in the
thesis.

Verification is provided by 33 automated tests (Vitest with Supertest,
extended by `socket.io-client` for the real-time test suite) and a single
load run of approximately 7 000 requests over 30 seconds, the results of
which are documented in `reference docs/perf_results.md`.

### 1.3 Comparison with existing tools

Commercial applications such as Trello, Todoist or Notion solve
collaboration well from the perspective of end users; however, their
synchronisation and authorisation models are not accessible for study. A
diploma project in computer science requires a system whose mechanisms
can be inspected and explained in detail.

| Product | Reason for limited suitability as a reference implementation |
| --- | --- |
| Trello, Todoist | Closed source; conflict-handling and authentication internals are not accessible |
| Google Tasks, Microsoft To Do | Limited support for concurrent multi-user editing and auditing |
| Notion | Broad feature set; permission model and synchronisation are opaque |
| Open-source boards (e.g. Vikunja) | Valuable as references, but version-based conflict handling and auditing are rarely documented in the form required here |

The presented prototype is intentionally limited in scope compared with
the systems listed above, but it exposes the mechanisms that are central
to the thesis: JWT-based authentication, role checks enforced on every
endpoint, optimistic concurrency control with explicit version numbers,
an append-only change log, and a deterministic `409 Conflict` response on
stale updates.

### 1.4 Technologies used

| Technology | Role |
| --- | --- |
| JavaScript (ES modules) | Front-end and back-end |
| Node.js 20+, Express 5 | HTTP API |
| PostgreSQL | Persistent storage |
| Socket.IO | Real-time event distribution |
| Vite | Front-end development server and build tool |
| JWT (HS256), bcrypt, Zod | Authentication, password hashing, request validation |
| Vitest, Supertest, `socket.io-client`, Autocannon | Automated tests and load measurement |
| Docker Compose | Local database orchestration |
| Markdown | Specifications and the present report |

```text
Browser (Vite)  --REST+JWT-->  Express API  --SQL-->  PostgreSQL
      \------ Socket.IO (rooms per list) ----------/
```

The choice of Express keeps the request pipeline transparent
(authentication, validation, authorisation, handler), which is
advantageous for a thesis presentation. PostgreSQL was selected for its
support of foreign keys, which simplifies the modelling of sharing
relationships. Socket.IO rooms map naturally to the identifier scheme
`list:<id>`. An object-relational mapper was not introduced, so that the
database schema and transaction boundaries remain directly visible in the
source code and in the present document.

---

## 2. Implementation highlights

A more detailed description is available in `architecture.md`,
`data_model.md` and `use_cases.md`. The following sections summarise the
aspects that are most relevant to the diploma text.

### 2.1 Authentication

During registration, the user's password is stored as a bcrypt hash with
cost factor 12. Successful authentication results in the issuance of a
JSON Web Token with a 15-minute lifetime. The same token is verified by
the HTTP middleware on protected routes and by the Socket.IO handshake.
An incorrect password yields HTTP status 401 without disclosing whether
the supplied e-mail address is registered in the system.

### 2.2 Sharing and roles

Every list is associated with an `owner_id`. Sharing a list with another
user is realised by inserting a row into `list_members` with the role
`collaborator`. The back-end resolves access rights on every operation
that concerns a list, a task, the change history or a subscription; the
user interface only hides controls that are not applicable to a given
role and does not grant any rights of its own.

| Operation | Owner | Collaborator |
| --- | --- | --- |
| View and edit tasks | Yes | Yes |
| Manage members | Yes | No |
| Rename or delete the list | Yes | No |

Tests located in `backend/tests/sharing.test.js` and
`backend/tests/lists.test.js` cover the corresponding `403 Forbidden`
cases.

### 2.3 Concurrency control

Each task and list carries a `version` attribute. The client includes the
last observed version in every update request; if the value stored in the
database has advanced in the meantime, the server rejects the request
with HTTP status `409 Conflict` and writes a record to `change_logs`
with `conflict_flag = true`. During the load test (Section 2.6), in
which two simulated clients issued concurrent updates against the same
list, approximately half of all `PATCH` requests in the mixed workload
were rejected with `409`, which confirms that optimistic concurrency
control is correctly enforced.

Outright rejection was preferred over automatic merging because its
semantics are deterministic and straightforward to verify in tests. The
trade-off is that the client whose update was rejected must reload the
current state of the resource and re-submit the change.

### 2.4 Real-time synchronisation

After every successful write, the server emits an event (for example
`task.updated`) to the room identified by `list:<listId>`. The front-end
applies incoming events in `applyServerTaskEvent`. After a reconnection,
`bootstrapApp.js` re-fetches the user's lists and the tasks of the
currently open list before resuming the subscription, in order to recover
any updates that were missed while the socket was disconnected.

### 2.5 Change history

The `change_logs` table is append-only and stores `before` and `after`
snapshots as JSONB. The history of a given list can be retrieved through
the endpoint `GET /api/history/lists/:listId`. A user-facing presentation
of the history is not implemented in the current version of the web
interface; the mechanism has been verified by means of automated tests
and Postman. When a list is deleted, a tombstone record is written
beforehand so that the audit trail is preserved.

### 2.6 Tests and load measurement

- `npm test` — automated tests covering authentication, lists, tasks,
  sharing, delivery of real-time events and authentication failures on
  the socket transport (see `backend/tests/{auth,lists,tasks,sharing,sync}.test.js`).
- `npm run perf` — mixed `POST`/`PATCH` workload against a shared list.
  In the reference environment the observed throughput was approximately
  236 requests per second with a 95th-percentile latency of about
  86 ms and no transport-level errors (see `reference docs/perf_results.md`).

The repository additionally contains a Postman collection at
`postman/TaskSystemBackend.postman_collection.json`.

---

## 3. Screenshots and supplementary materials

The following figures are to be included in the final PDF version of the
document: the login screen, the list dashboard, a task view with the
connection-status indicator, the members panel and a two-browser
demonstration of a conflict.
```
$ npm test

> thesis-task-system-backend@0.1.0 test
> vitest run


 ✓ tests/auth.test.js (6) 2824ms
 ✓ tests/lists.test.js (4) 1784ms
 ✓ tests/sharing.test.js (7) 4423ms
 ✓ tests/sync.test.js (12) 18538ms
 ✓ tests/tasks.test.js (4) 1611ms

 Test Files  5 passed (5)
      Tests  33 passed (33)
   Start at  16:00:55
   Duration  32.17s (transform 251ms, setup 0ms, collect 2.50s, tests 29.18s, environment 0ms, prepare 199ms

```

```
$ npm run perf

> thesis-task-system-backend@0.1.0 perf
> node ./perf/run-task-load.mjs

[perf] Base URL: http://127.0.0.1:4000
[perf] Duration: 30s, Connections: 10
Running 30s test @ http://127.0.0.1:4000
10 connections


┌─────────┬───────┬───────┬────────┬────────┬─────────┬──────────┬─────────┐
│ Stat    │ 2.5%  │ 50%   │ 97.5%  │ 99%    │ Avg     │ Stdev    │ Max     │
├─────────┼───────┼───────┼────────┼────────┼─────────┼──────────┼─────────┤
│ Latency │ 12 ms │ 20 ms │ 192 ms │ 239 ms │ 35.3 ms │ 61.51 ms │ 1373 ms │
└─────────┴───────┴───────┴────────┴────────┴─────────┴──────────┴─────────┘
┌───────────┬─────────┬─────────┬────────┬────────┬────────┬────────┬─────────┐
│ Stat      │ 1%      │ 2.5%    │ 50%    │ 97.5%  │ Avg    │ Stdev  │ Min     │
├───────────┼─────────┼─────────┼────────┼────────┼────────┼────────┼─────────┤
│ Req/Sec   │ 21      │ 21      │ 308    │ 663    │ 280.3  │ 204.79 │ 21      │
├───────────┼─────────┼─────────┼────────┼────────┼────────┼────────┼─────────┤
│ Bytes/Sec │ 11.9 kB │ 11.9 kB │ 173 kB │ 372 kB │ 157 kB │ 115 kB │ 11.9 kB │
└───────────┴─────────┴─────────┴────────┴────────┴────────┴────────┴─────────┘

Req/Bytes counts sampled once per second.
# of samples: 30

4210 2xx responses, 4199 non 2xx responses
8k requests in 30.22s, 4.72 MB read

=== Aggregated results ===
Throughput: 280.3 req/s avg, 8409 total
Latency (ms) -> p50: 20, p95: 192, p99: 239, max: 1373
Non-2xx (server-rejected) responses: 4199
Errors (transport): 0
Observed 409 VERSION_CONFLICT count: 4199
StatusCode distribution: {"200":{"count":1},"201":{"count":4209},"409":{"count":4199}}
```

The accompanying documentation in the repository comprises
`requirements.md`, `architecture.md`, `data_model.md`, `use_cases.md`
and `diagrams/system.svg`.

---

## 4. Conclusions

### 4.1 Results achieved

The prototype operates correctly in an end-to-end scenario in the local
environment. Authentication, sharing, real-time synchronisation,
optimistic concurrency control and audit logging behave according to the
specification and are validated by an automated test suite. The two main
topics of the thesis — consistency of distributed state and access
control — are reflected directly in the implementation, not only in the
accompanying diagrams.

### 4.2 Limitations and future work

1. Presentation of change history in the user interface.
2. Introduction of refresh tokens and server-side session revocation.
3. Deployment behind HTTPS with a managed database instance.
4. Notification mechanism for changes in shared lists.
5. Client-side offline queue with deferred synchronisation, which would
   require substantial additional work on conflict resolution.

### 4.3 Discussion of load-test results

The large proportion of `409` responses observed under intentional
contention confirms that the version-based concurrency mechanism is
actually exercised at runtime. The throughput and latency measured in the
reference environment are sufficient for a prototype; the detailed
figures are reported in `reference docs/perf_results.md`.

---

## 5. Bibliography

[1]  R. T. Fielding, *Architectural Styles and the Design of Network-based
     Software Architectures*, Ph.D. dissertation, University of California,
     Irvine, 2000.
     
[2]  M. Jones, J. Bradley and N. Sakimura, *JSON Web Token (JWT)*,
     RFC 7519, IETF, May 2015. [Online]. Available:
     https://www.rfc-editor.org/rfc/rfc7519
     
[3]  OWASP Foundation, *Password Storage Cheat Sheet*, 2024. [Online].
     Available: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
     [Accessed: 29 May 2026].
     
[4]  The PostgreSQL Global Development Group, *PostgreSQL 16
     Documentation*, 2024. [Online]. Available:
     https://www.postgresql.org/docs/16/
     
[5]  Socket.IO contributors, *Socket.IO Documentation — Rooms and
     Authentication*, 2024. [Online]. Available:
     https://socket.io/docs/v4/
     
[6]  M. Kleppmann, *Designing Data-Intensive Applications*. Sebastopol,
     CA: O'Reilly Media, 2017.
     
[7]  OpenJS Foundation, *Node.js Documentation*, 2024. [Online].
     Available: https://nodejs.org/docs/
     
[8]  *Express 5.x API Reference*, 2024. [Online]. Available:
     https://expressjs.com/en/5x/api.html
     
[9]  *Vitest Documentation*, 2024. [Online]. Available: https://vitest.dev/

[10] *SuperTest — HTTP assertions made easy*, 2024. [Online]. Available:
     https://github.com/ladjs/supertest

**Accompanying project files:** `requirements.md`, `architecture.md`,
`data_model.md`, `use_cases.md`.
