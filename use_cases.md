# Use Case Model

## Project Context
**Project title:** Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms.

## 1. Purpose of the Use Case Model
This use case model defines how the MVP system should behave from both user and engineering perspectives.

It is intended to:
- describe functional behavior in a structured, testable form,
- make backend-authoritative synchronization rules explicit,
- capture security and role-based access control constraints in every critical flow,
- document concurrent editing and conflict handling as first-class system behavior,
- support thesis documentation and LLM-assisted implementation/testing workflows.

## 2. System Actors
- `Guest` (unauthenticated user)
- `Authenticated User`
- `List Owner` (authenticated user with `owner` role for a list)
- `Collaborator` (authenticated user with `collaborator` role for a shared list)
- `Backend System` (authoritative service layer enforcing validation, auth, consistency)
- `Database` (persistent storage for domain state and history)

## 3. Actor Descriptions
- **Guest:** Can access registration and login only; has no access to protected resources.
- **Authenticated User:** Can manage own private lists and tasks, and access shared lists if membership exists.
- **List Owner:** Controls sharing/membership for owned lists and can perform all list/task operations within authorization boundaries.
- **Collaborator:** Can view and edit tasks in shared lists according to MVP permissions, but cannot manage membership.
- **Backend System:** Validates input, authenticates JWT, enforces authorization, applies business/conflict rules, writes `ChangeLog`, emits sync events.
- **Database:** Stores canonical state (`User`, `List`, `Task`, `ListMember`, `ChangeLog`) with integrity constraints.

## 4. System Scope
### In Scope (MVP)
- registration and login,
- private list creation and management,
- task CRUD in owned/shared lists (within role constraints),
- list sharing with roles `owner` and `collaborator`,
- real-time synchronization of accepted changes,
- deterministic handling of simultaneous edits,
- simple change history view,
- backend-enforced authentication/authorization/validation.

### Optional (Post-MVP)
- notifications,
- offline mode with delayed synchronization,
- advanced merge strategies beyond basic deterministic conflict policy,
- productivity analytics.

### Out of Scope (Initial Thesis MVP)
- native mobile clients,
- calendar/file integrations,
- advanced workflow automation,
- social/public marketplace features.

## 5. Main Use Case Catalog
| ID | Use Case | Primary Actor | Priority |
| --- | --- | --- | --- |
| `UC-01` | User Registration | `Guest` | MVP |
| `UC-02` | User Login | `Guest` | MVP |
| `UC-03` | Create Private List | `Authenticated User` | MVP |
| `UC-04` | Create Task | `Authenticated User` / `Collaborator` | MVP |
| `UC-05` | Edit Task | `Authenticated User` / `Collaborator` | MVP |
| `UC-06` | Share List with Another User | `List Owner` | MVP |
| `UC-07` | View Shared List | `Collaborator` | MVP |
| `UC-08` | Synchronize Task Changes in Real Time | `Backend System` | MVP |
| `UC-09` | Handle Simultaneous Task Edits | `Backend System` | MVP |
| `UC-10` | View Change History | `Authenticated User` / `Collaborator` | MVP |
| `UC-11` | Receive Notifications | `Authenticated User` | Optional |
| `UC-12` | Offline Work and Delayed Sync | `Authenticated User` | Optional |

## 6. Actor-to-Use-Case Mapping (Short)
| Actor | Main Use Cases |
| --- | --- |
| `Guest` | `UC-01`, `UC-02` |
| `Authenticated User` | `UC-03`, `UC-04`, `UC-05`, `UC-10` |
| `List Owner` | `UC-06` (+ full owner rights on `UC-04/05/10`) |
| `Collaborator` | `UC-04`, `UC-05`, `UC-07`, `UC-10` (within role limits) |
| `Backend System` | `UC-08`, `UC-09` (system-level behavior) |

## 7. Detailed Use Cases

## UC-01: User Registration
**Goal:** Create a new user account with secure credential storage.  
**Primary actor:** `Guest`  
**Preconditions:** User is not authenticated; registration endpoint is available.  
**Trigger:** Guest submits registration form.  
**Main success scenario:**
1. Guest submits email, password, and basic profile data.
2. Backend validates payload format and uniqueness constraints.
3. Backend hashes password using a strong algorithm (Argon2/bcrypt).
4. Backend creates `User` record in database.
5. Backend returns success response (and optional immediate authenticated session if configured).
**Alternative flows / exceptions:**
- Email already exists -> backend rejects with validation error.
- Payload invalid (email/password policy not met) -> backend rejects with validation details.
- Persistence failure -> backend returns controlled server error; no partial account state.
**Postconditions:** New `User` exists with hashed password; no plaintext credentials stored.  
**Security / consistency notes:** Registration must be server-validated; password hashing is mandatory; idempotency and unique email constraint prevent duplicate identities.

## UC-02: User Login
**Goal:** Authenticate user and establish an authorized session context.  
**Primary actor:** `Guest`  
**Preconditions:** User account exists; login endpoint is available.  
**Trigger:** Guest submits login credentials.  
**Main success scenario:**
1. Guest sends email and password.
2. Backend validates request structure.
3. Backend loads user by email and verifies password hash.
4. Backend issues signed JWT with expiration.
5. Client stores token in runtime context and uses it for protected REST/WebSocket access.
**Alternative flows / exceptions:**
- Invalid credentials -> backend denies authentication.
- Token generation/configuration failure -> backend returns controlled error.
- Expired/invalid JWT in subsequent requests -> backend denies access until re-login.
**Postconditions:** Authenticated session established via valid JWT.  
**Security / consistency notes:** Authentication and token verification are backend-only responsibilities; protected operations must never trust client-only auth state.

## UC-03: Create Private List
**Goal:** Create a new list owned by the authenticated user for private task management.  
**Primary actor:** `Authenticated User`  
**Preconditions:** Valid JWT; user identity resolved by backend.  
**Trigger:** User submits "create list" action.  
**Main success scenario:**
1. User sends list metadata (e.g., name).
2. Backend authenticates token and validates payload.
3. Backend creates `List` with `owner_id = current_user`, `visibility_type = private`, initial `version`.
4. Backend persists list and optional owner membership representation.
5. Backend returns canonical list state.
**Alternative flows / exceptions:**
- Missing/invalid token -> request denied.
- Invalid list name -> validation error.
- Persistence failure -> controlled error; list not created.
**Postconditions:** Private list exists and is owned by requester.  
**Security / consistency notes:** Ownership is assigned server-side; backend is source of truth for list metadata and version.

## UC-04: Create Task
**Goal:** Add a task to a list the actor is authorized to modify.  
**Primary actor:** `Authenticated User` (or `Collaborator` with write permissions)  
**Preconditions:** Valid JWT; target list exists; actor has write access for list.  
**Trigger:** Actor submits "create task" action.  
**Main success scenario:**
1. Actor sends task payload with target `list_id`.
2. Backend authenticates actor and validates payload schema.
3. Backend checks list membership/ownership and role permissions.
4. Backend creates `Task` with initial `version`, `last_updated_by`, timestamps.
5. Backend writes matching `ChangeLog` entry.
6. Backend returns canonical task state and emits list-scoped sync event.
**Alternative flows / exceptions:**
- Actor lacks list access -> authorization error.
- Actor has read-only rights (if configured later) -> authorization error.
- Invalid task data -> validation error.
**Postconditions:** Task is persisted and visible to authorized clients.  
**Security / consistency notes:** Authorization must be list-scoped and server-enforced; sync event is emitted only after successful commit.

## UC-05: Edit Task
**Goal:** Update task fields while preserving consistency and auditability.  
**Primary actor:** `Authenticated User` / `Collaborator`  
**Preconditions:** Valid JWT; task exists; actor has write rights; client includes known task `version` (or equivalent marker).  
**Trigger:** Actor submits task update.  
**Main success scenario:**
1. Actor sends update payload with task identifier and known version.
2. Backend authenticates, validates payload, and checks authorization.
3. Backend compares client version with persisted version.
4. If no conflict, backend applies update, increments version, updates `last_updated_by`.
5. Backend writes `ChangeLog` entry.
6. Backend returns accepted canonical state and emits `task.updated` event.
**Alternative flows / exceptions:**
- Task not found or no access -> not found/authorization error (consistent policy).
- Validation failure -> update rejected.
- Stale client version -> conflict response (handled by `UC-09` policy).
**Postconditions:** Either canonical updated task is stored, or update is rejected with explicit reason.  
**Security / consistency notes:** Backend authoritative state and version checks prevent silent overwrite; all accepted updates are traceable in history.

## UC-06: Share List with Another User
**Goal:** Grant controlled access to a list by assigning collaborator membership.  
**Primary actor:** `List Owner`  
**Preconditions:** Valid JWT; actor is owner of target list; target user exists.  
**Trigger:** Owner submits share action with user identifier and role (`collaborator` in MVP).  
**Main success scenario:**
1. Owner selects list and target user.
2. Backend authenticates owner and validates request payload.
3. Backend verifies ownership of the list.
4. Backend creates or updates `ListMember` relation with role.
5. Backend logs action in `ChangeLog` (`share`/membership event).
6. Backend returns updated membership state and emits access-change event.
**Alternative flows / exceptions:**
- Target user does not exist -> validation error.
- Actor is not owner -> authorization error.
- Duplicate membership -> idempotent success or controlled update response.
**Postconditions:** Target user gains list access according to assigned role.  
**Security / consistency notes:** Sharing is owner-only; membership data in backend/DB is canonical permission source.

## UC-07: View Shared List
**Goal:** Access list and tasks shared with the user.  
**Primary actor:** `Collaborator`  
**Preconditions:** Valid JWT; user has membership relation for target list.  
**Trigger:** Collaborator opens shared list.  
**Main success scenario:**
1. Collaborator requests list data.
2. Backend authenticates token and resolves requester identity.
3. Backend checks ownership/membership authorization for list.
4. Backend returns list details, tasks, and relevant metadata (including versions).
5. Client subscribes (or remains subscribed) to real-time events for that list.
**Alternative flows / exceptions:**
- Membership missing/revoked -> access denied.
- Token invalid/expired -> authentication failure.
- List deleted -> not found response.
**Postconditions:** Authorized collaborator sees current canonical list snapshot.  
**Security / consistency notes:** Read authorization is server-side; client visibility must derive from backend response, not cached assumptions.

## UC-08: Synchronize Task Changes in Real Time
**Goal:** Propagate accepted backend task changes to all relevant connected clients with low latency.  
**Primary actor:** `Backend System`  
**Preconditions:** Clients are authenticated and subscribed to authorized list channels; mutation has been accepted and committed.  
**Trigger:** Any task/list mutation is committed by backend.  
**Main success scenario:**
1. Backend commits canonical state change in database.
2. Backend creates history entry where applicable.
3. Backend emits list-scoped event (`task.created`, `task.updated`, etc.) with canonical payload/version.
4. Connected authorized clients receive event.
5. Clients update local state to match backend canonical state.
**Alternative flows / exceptions:**
- Client disconnected -> event not delivered immediately; client recovers via reconnect + snapshot refresh.
- Event processing failure on client -> client requests fresh state snapshot.
- Unauthorized subscription attempt -> backend rejects subscription.
**Postconditions:** Connected clients converge toward backend state; disconnected clients can recover on reconnect.  
**Security / consistency notes:** Synchronization is a backend-driven system behavior; only backend-accepted state is broadcast.

## UC-09: Handle Simultaneous Task Edits
**Goal:** Resolve near-concurrent updates deterministically without corrupting canonical state.  
**Primary actor:** `Backend System`  
**Preconditions:** Two or more clients attempt updates on same task close in time; each request carries known version marker.  
**Trigger:** Backend detects stale/mismatched version during update attempt.  
**Main success scenario:**
1. Backend receives concurrent update requests.
2. First valid request is committed and increments task version.
3. Subsequent request with stale version is detected as conflict.
4. Backend applies configured deterministic MVP conflict policy (recommended: reject stale write).
5. Backend returns explicit conflict response to stale requester.
6. Backend emits final accepted canonical state to subscribers.
7. Backend logs conflict context in `ChangeLog` (`conflict_flag`, client/server version metadata when stored).
**Alternative flows / exceptions:**
- If configured policy is `last-write-wins`, backend applies deterministic overwrite and still logs conflict context.
- Repeated stale retries -> backend keeps rejecting until client refreshes state.
**Postconditions:** Canonical state remains consistent; all clients can converge to accepted result; conflict event is traceable.  
**Security / consistency notes:** Conflict handling is backend-enforced and explicit; no client can force canonical overwrite without passing policy checks.

## UC-10: View Change History
**Goal:** Inspect list-level audit trail of important changes for traceability.  
**Primary actor:** `Authenticated User` / `Collaborator` (authorized for list)  
**Preconditions:** Valid JWT; user has read access to target list; `ChangeLog` entries exist or empty history is supported.  
**Trigger:** Actor opens history view for a list.  
**Main success scenario:**
1. Actor requests history for list.
2. Backend authenticates and authorizes list access.
3. Backend returns paginated `ChangeLog` entries (actor, action, target, timestamp, optional conflict marker).
4. Client displays timeline of who changed what and when.
**Alternative flows / exceptions:**
- Unauthorized list access -> access denied.
- Large history -> paginated response.
- No entries -> empty history state returned successfully.
**Postconditions:** Authorized actor can review traceable mutation history.  
**Security / consistency notes:** History access follows same list authorization boundaries as live data; logs should be append-only in normal operation.

## 8. Role-Based Behavior Differences
### Role Model (MVP)
- `owner`
- `collaborator`

### Behavioral Differences
- **Sharing and membership management:** owner-only.
- **List ownership semantics:** only owner is authority for access grants/revocations.
- **Task operations in shared lists:** owner and collaborator can create/edit tasks (within MVP policy).
- **History visibility:** both roles can view history for accessible lists.
- **Permission enforcement point:** always backend; frontend role hints are non-authoritative.

### Permission Matrix (MVP)
| Operation | Owner | Collaborator |
| --- | --- | --- |
| View shared list | Yes | Yes |
| Create/edit/delete task | Yes | Yes |
| Share list / manage members | Yes | No |
| View change history | Yes | Yes |
| Change ownership | No (not in MVP) | No |

## 9. Synchronization and Concurrent Editing Scenarios
### S1: Standard Real-Time Propagation
1. User A edits task in shared list.
2. Backend validates/authenticates/authorizes and commits update.
3. Backend emits canonical event to subscribed clients.
4. User B sees update without manual refresh.

### S2: Reconnect and State Recovery
1. Collaborator loses connection.
2. Owner continues editing tasks.
3. Collaborator reconnects and re-authenticates.
4. Client fetches snapshot and resumes events.
5. Local state converges to backend canonical state.

### S3: Simultaneous Edit Conflict
1. User A and User B edit same task almost simultaneously.
2. Backend accepts first valid write.
3. Backend detects stale version in second write.
4. Backend applies deterministic conflict policy and returns explicit result.
5. Final accepted state is broadcast to all clients.

## 10. MVP Use Cases vs Optional Use Cases
### MVP Use Cases
- `UC-01` User Registration
- `UC-02` User Login
- `UC-03` Create Private List
- `UC-04` Create Task
- `UC-05` Edit Task
- `UC-06` Share List with Another User
- `UC-07` View Shared List
- `UC-08` Synchronize Task Changes in Real Time
- `UC-09` Handle Simultaneous Task Edits
- `UC-10` View Change History

### Optional Use Cases
- `UC-11` Receive Notifications (optional extension)
- `UC-12` Offline Work and Delayed Sync (optional extension)

## 11. How These Use Cases Reflect Engineering Scope (Not Only End-User Features)
This model is engineering-focused because it treats security, synchronization, and consistency as core use-case logic rather than hidden implementation details.

Specifically:
- backend authority is explicit in every write and sync use case,
- authorization checks are embedded in business flows (not only in a separate security chapter),
- concurrent editing is modeled as an explicit system case (`UC-09`),
- change traceability (`UC-10`) is part of core behavior, not an afterthought,
- system-level actor behavior (`Backend System`) is represented, capturing distributed architecture responsibilities.

## 12. Use Case Decisions Summary
- Backend is the source of truth for all persisted and synchronized state.
- Access control is enforced server-side using ownership and membership (`owner`, `collaborator`).
- Real-time synchronization is modeled as backend-driven event propagation after commit.
- Concurrent editing is handled by deterministic MVP policy (recommended default: reject stale writes).
- Change history is append-only and list-scoped for traceability and technical verification.
- Optional features are explicitly separated to protect MVP feasibility.

## 13. Open Questions / To Be Confirmed
- Final conflict policy selection for MVP: strict stale-write rejection vs last-write-wins.
- Exact collaborator permission boundaries (e.g., task deletion/reorder rights if constrained further).
- Required `ChangeLog` detail level (summary snapshots vs richer field-level diffs).
- Final session policy details (JWT lifetime and whether refresh flow is included in thesis MVP).
- Exact acceptance thresholds for synchronization latency and load tests in thesis evaluation.
