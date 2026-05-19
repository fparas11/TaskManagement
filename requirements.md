# Requirements

**Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms**

This file covers scope, MVP boundaries, and what the system must do. Structure and persistence details are in `architecture.md` and `data_model.md`; scenarios are in `use_cases.md`.

The server holds authoritative state for all persisted data and synchronized updates.

## Engineering focus

The thesis problem is not “build a to-do app” but **how to keep shared data secure and consistent** when several clients edit the same list in near real time. Task lists are the domain used to demonstrate:

- authentication and role-based access,
- private and shared resources,
- WebSocket synchronization,
- concurrent edits and conflict handling,
- a simple audit trail and tests.

## Project goal

A working prototype where users register, manage private or shared lists, collaborate on tasks, see updates in near real time, and rely on the backend for permissions, consistency, and conflict resolution.

## In scope (MVP)

- registration and login,
- private and shared lists,
- roles: `owner`, `collaborator`,
- task CRUD,
- near real-time sync (Socket.IO),
- change history (API + `change_logs` table),
- API tests and a basic load run.

## Optional (not required for MVP)

- notifications,
- offline mode,
- productivity analytics,
- advanced merge strategies,
- session revocation UI.

## Out of scope (initial MVP)

- native mobile app,
- calendar/file integrations,
- workflow automation,
- enterprise admin features.

## Actors and objects

**Actors:** guest, authenticated user, list owner, collaborator.

**Main entities:** `User`, `List`, `Task`, `ListMember`, `ChangeLog` (see `data_model.md`).

## Functional requirements

### Authentication
- [x] Register with validated credentials.
- [x] Log in; identify current user.
- [x] Deny unauthenticated access to protected resources.

### Lists
- [x] Create private lists.
- [x] Edit/delete lists the user owns.
- [x] Distinguish private vs shared lists.

### Tasks
- [x] CRUD tasks in authorized lists.
- [x] Persist accepted changes.

### Sharing
- [x] Owner shares a list and assigns roles.
- [x] Enforce permissions on every backend operation.

### Real-time sync
- [x] Propagate accepted changes to connected clients.
- [x] Refresh from server on reconnect (`bootstrapApp.js` snapshot on socket connect).
- [x] Clients converge to server-accepted state.

### Conflicts
- [x] Detect concurrent edits via `version` (or equivalent).
- [x] Apply documented policy: **reject-stale-write** → `409 VERSION_CONFLICT`, log with `conflict_flag`.
- [x] Surface accepted state after conflict (REST + broadcast).

### History
- [x] Record important changes in `change_logs`.
- [x] `GET /api/history/lists/:listId` (paginated). Web UI for history is deferred.

### Validation and errors
- [x] Server-side validation.
- [x] Predictable errors for invalid, unauthorized, or stale requests.

### Verification
- [x] API tests: auth, lists, tasks, sharing, sync (`backend/tests/`).
- [x] Authorization tests in the same suite.
- [x] Load scenario: `npm run perf` → `reference docs/perf_results.md`.

## Non-functional requirements

**Security:** hashed passwords only; JWT on protected routes; authorization on the server; validated input.

**Consistency:** server is authoritative; documented conflict policy; clients eventually match server state after sync/reconnect.

**Performance:** responsive API under normal use; low enough sync latency for collaboration; one realistic load test for the thesis.

**Reliability:** invalid input must not corrupt data; reconnect should recover state.

**Maintainability:** clear split between frontend, backend, and database.

## Priorities (when trade-offs appear)

1. Correctness and consistency  
2. Security and access control  
3. Clear architecture  
4. Real-time sync  
5. Conflict handling  
6. Tests and evidence  
7. UI polish  
8. Optional features  

## MVP done when

- register/login works,
- private list + share with collaborator,
- collaborator edits within role rules,
- shared changes sync in near real time,
- history is stored and readable via API,
- at least one concurrent-edit scenario is handled with a documented rule,
- API tests pass,
- implementation matches `architecture.md` and `data_model.md`.

## Success criteria

End-to-end MVP works; roles are enforced; sync and conflict behavior are testable and explainable in the thesis report.
