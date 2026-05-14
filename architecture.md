# Architecture Document

## Project Title
Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms

## 1. Purpose of the Architecture
This document defines the target system architecture for the thesis prototype.  
Its purpose is to:
- describe how the system solves a distributed engineering problem (not only a UI/business problem),
- define clear boundaries between frontend, backend, database, and real-time communication,
- document consistency, synchronization, security, and authorization assumptions,
- support implementation, testing, and thesis reporting with one coherent technical reference.

The architecture is written for both human readers and LLM-assisted development/documentation workflows.

## 2. System Context and Engineering Problem
The system is a distributed, multi-user application where:
- users operate from multiple clients/devices,
- shared lists can be edited concurrently,
- changes should propagate in near real time,
- access must be controlled by roles and backend checks,
- data must remain consistent under concurrent updates.

Primary engineering problem:
How to maintain secure and consistent shared state in a client-server system with real-time collaboration and controlled conflict handling.

This framing is intentional: the thesis scope is centered on distributed synchronization, authorization, and implementation quality, while "task management" is the domain context.

## 3. High-Level Architecture Overview
Architecture style: layered client-server with an additional real-time channel.

- **Client layer (Frontend Web App)**: UI, local state, API/WebSocket communication.
- **Application layer (Backend API + Sync Engine)**: authentication, authorization, business rules, validation, conflict handling, event broadcasting.
- **Data layer (Relational Database)**: durable storage, relations, integrity, version/history records.
- **Real-time communication layer**: server-pushed updates to connected clients subscribed to specific lists.

Backend is the authoritative source of truth for persisted and synchronized state.

### Simple ASCII Architecture Diagram
```text
+------------------------+         HTTPS (REST)         +------------------------------+
|  Frontend Client A     |  -------------------------->  |                              |
|  (Web UI + Local State)|                               |      Backend Application      |
+------------------------+  <--------------------------  | (API, AuthZ, Sync, Conflict) |
          ^                     JSON responses           |                              |
          |                                              +---------------+--------------+
          | WebSocket events                                             |
          |                                                              | SQL (transactions)
          v                                                              v
+------------------------+                               +------------------------------+
|  Frontend Client B     | <---------------------------> |         PostgreSQL            |
|  (Shared List Session) |        server-broadcast       | (Users, Lists, Tasks, Roles, |
+------------------------+         list updates          |  ChangeLog, Versions)         |
                                                        +------------------------------+
```

## 4. Main Components and Responsibilities

### 4.1 Frontend
- presents authentication, list, task, sharing, and history views,
- sends REST requests for authenticated CRUD and membership actions,
- maintains authenticated session context (token handling in client runtime),
- opens and maintains WebSocket connection after authentication,
- applies server-confirmed updates to local state,
- handles conflict/validation feedback returned by backend.

### 4.2 Backend
- exposes authentication and domain REST endpoints,
- issues and validates JWTs,
- verifies password hashes during login,
- enforces authorization checks for every protected action,
- validates request payloads before business logic,
- executes list/task/share operations with transaction safety where needed,
- writes change history entries,
- publishes real-time events to subscribed clients,
- enforces conflict handling policy for concurrent edits.

### 4.3 Database
- stores `User`, `List`, `Task`, `ListMember`/role mapping, and `ChangeLog`,
- enforces relational integrity (foreign keys, required constraints),
- supports concurrency metadata (e.g., `version`, `updated_at`),
- supports audit/history retrieval for list changes.

### 4.4 Real-Time Communication Layer
- keeps a persistent client-server channel (e.g., WebSocket/Socket.IO),
- authorizes connection and list subscription,
- broadcasts accepted state changes from backend to all relevant clients,
- supports reconnect + resubscribe logic to recover current state.

## 5. Main Data Flows

### 5.1 Registration / Login
1. User submits credentials.
2. Backend validates input.
3. Registration: password is hashed and stored.
4. Login: hash is verified.
5. Backend issues JWT with expiration.
6. Client uses JWT for protected REST requests and socket authorization.

### 5.2 Private List Management
1. Authenticated user creates/edits/deletes own list and tasks via REST.
2. Backend validates token, input, ownership/permissions.
3. Backend persists changes and records `ChangeLog` entries.
4. Backend returns accepted state; client updates UI.

### 5.3 Shared List Collaboration
1. Owner shares list with another user and assigns role (`owner`, `collaborator`).
2. Membership relation is persisted.
3. Collaborator accesses the list according to role rules.
4. All writes are still validated and authorized server-side.

### 5.4 Real-Time Synchronization
1. A client sends mutation request (REST or defined command channel).
2. Backend validates + authorizes + applies policy (including conflict checks).
3. Backend commits accepted change and history.
4. Backend emits update event to all clients subscribed to that list.
5. Clients apply event and converge to backend state.

### 5.5 Change History
1. On important mutations, backend appends a `ChangeLog` record.
2. History endpoint returns list-scoped log entries.
3. UI displays who changed what and when.

### End-to-End Shared-List Update (Numbered Example)
1. User A edits task title in shared list `L1` and sends update with current task version.
2. Backend authenticates JWT and checks that User A has write access in `L1`.
3. Backend validates payload and compares client version with persisted version.
4. If no conflict: backend updates task, increments version, stores `ChangeLog`.
5. Backend returns success to User A and emits `task.updated` event to all `L1` subscribers.
6. User B receives event and updates local state without refresh.
7. If conflict exists: backend rejects or applies deterministic policy, then broadcasts final accepted state (and optional conflict notice).

## 6. Security Architecture

### 6.1 Authentication
- registration + login flow with secure credential handling,
- JWT-based authenticated access for protected endpoints,
- token expiration enforced by backend,
- WebSocket/session handshake must be authenticated.

### 6.2 Authorization
- backend-enforced role checks on each protected operation,
- owner-only operations for list sharing/membership management,
- collaborator permissions limited to defined collaboration actions,
- unauthorized access attempts return consistent denial responses.

### 6.3 JWT Usage
- short-lived access JWT recommended for MVP,
- JWT contains identity claims needed for backend auth context,
- JWT signature verified on each request/socket auth step,
- invalid/expired JWT always rejected.

### 6.4 Password Hashing
- plaintext passwords are never stored,
- use strong one-way hashing (`Argon2` preferred, `bcrypt` acceptable),
- login uses hash verification only.

### 6.5 Input Validation
- schema-based validation at API boundary,
- strict handling for malformed payloads and invalid identifiers,
- validation failures must not modify state.

### 6.6 Trust Boundaries
- **Untrusted zone**: client UI, browser runtime, inbound network payloads.
- **Trusted processing zone**: backend validation/auth/authz/business logic.
- **Persistence zone**: database accessed only through backend, not directly by clients.

No authorization decision is trusted from frontend state alone.

## 7. Synchronization Architecture

### 7.1 Server as Source of Truth
- client state is a cached/derived representation,
- only backend-accepted mutations become authoritative,
- broadcast payloads represent accepted canonical state transitions.

### 7.2 WebSocket Event Flow
- client authenticates and subscribes to permitted lists,
- backend publishes list-scoped events (`task.created`, `task.updated`, etc.),
- clients process events idempotently where possible.

### 7.3 Reconnect Behavior
- on disconnect, client attempts reconnect and re-auth,
- after reconnect, client resubscribes and requests current state snapshot,
- snapshot + subsequent events restore convergence.

### 7.4 Conflict Handling Strategy
MVP-compatible strategy:
- each mutable entity carries concurrency marker (`version` and/or `updated_at`),
- client sends known version with update,
- backend detects stale writes,
- backend applies deterministic policy (recommended: reject stale update or last-write-wins),
- final accepted state is broadcast and logged.

Advanced merge logic is optional and outside MVP unless explicitly implemented.

## 8. Data Consistency Assumptions
- backend/database commit order defines accepted system history,
- all protected mutations are validated and authorized before persistence,
- clients may observe temporary divergence during network delay/disconnect,
- after reconnect and event replay/snapshot refresh, clients should converge,
- conflict outcomes are deterministic under the selected MVP policy,
- eventual consistency between clients is acceptable; backend consistency is mandatory.

## 9. Scalability and Performance Considerations
- maintain stateless REST handlers where practical (JWT supports horizontal API scaling),
- scope WebSocket broadcasts to list-specific rooms/subscriptions,
- index common lookups (`user_id`, `list_id`, membership relations, timestamps),
- keep payloads compact for frequent sync events,
- use pagination/limits for history and large list views,
- define thesis-appropriate load profile (concurrent users + key endpoints + sync latency observations).

## 10. Reliability and Failure Handling
- transactionally protect multi-step writes (e.g., mutation + history record),
- return explicit error classes (auth failure, validation failure, conflict, server error),
- prevent partial writes on failed operations,
- support reconnect and state resynchronization after temporary outages,
- keep operational logs for diagnosis of auth/sync/conflict issues.

## 11. Suggested Deployment View
Proposed MVP deployment (single environment):
- **Frontend**: static web app hosting (or reverse-proxy-served SPA),
- **Backend**: Node.js service container/process,
- **Database**: PostgreSQL instance,
- **Transport**: HTTPS + WebSocket over TLS,
- **Secrets/config**: environment variables for JWT secret, DB credentials, CORS origins.

For thesis prototype, a single backend instance is acceptable if limits are documented.  
Horizontal scaling is a future extension.

## 12. Risks and Architectural Trade-Offs
- **Real-time complexity vs delivery risk**: richer sync semantics increase complexity; MVP favors simple deterministic conflict policy.
- **JWT simplicity vs revocation control**: JWT is practical for MVP, but advanced revocation/rotation is optional.
- **Strong backend checks vs implementation speed**: strict validation/authz increases development effort but is core to thesis quality.
- **History granularity vs storage cost**: richer audit detail improves analysis but increases schema and storage complexity.
- **Single-instance deployment vs resilience**: simpler to implement and document; lower fault tolerance than distributed deployment.

## 13. Architecture Decisions Summary
- System is designed as a distributed client-server architecture with backend authority.
- MVP includes authentication, role-based authorization, real-time synchronization, conflict handling, and change history.
- Synchronization uses server-validated updates and server-broadcast events.
- Security baseline includes JWT auth, password hashing, backend authorization, and boundary validation.
- Conflict handling is explicit, deterministic, and documented as an MVP policy.
- Optional extensions (offline-first sync, advanced merge logic, notifications) are deferred until MVP stability.

## 14. Open Questions / To Be Confirmed
- Final backend framework choice (`Express` vs `NestJS`) and rationale.
- Final ORM/data-access layer choice (`Prisma` or alternative).
- Exact JWT lifetime and refresh-token policy for thesis scope.
- Selected conflict policy for MVP (`reject stale write` vs `last-write-wins`).
- Required depth of load testing and target acceptance thresholds.
- Required level of audit detail in `ChangeLog` (full diff vs summarized event record).

## Why This Is Appropriate Engineering Scope for a Diploma Thesis
This architecture is thesis-appropriate because it addresses non-trivial distributed systems concerns with measurable technical depth:
- concurrent multi-user state synchronization,
- explicit trust boundaries and security controls,
- enforceable authorization model over shared resources,
- deterministic conflict handling with consistency assumptions,
- testable API/synchronization behavior and documented trade-offs.

The scope is broad enough to demonstrate architecture and implementation competence, but constrained enough to remain feasible within MVP and thesis timelines.

## Proposed Technology Stack (To Confirm During Implementation)
The following stack is proposed (not assumed as already implemented):
- frontend: `React`,
- backend: `Node.js` (`Express` or `NestJS`),
- database: `PostgreSQL`,
- real-time channel: `WebSocket` (e.g., `Socket.IO`),
- auth: `JWT`,
- password hashing: `Argon2` (or `bcrypt`),
- validation: schema-based server validation.

These choices are consistent with project requirements and can be finalized with implementation constraints and supervisor feedback.
