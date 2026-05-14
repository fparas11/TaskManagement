# Data Model

## 1. Purpose of the Data Model
This data model defines the persistent domain structure for the thesis system: a secure, collaborative task management application with client-server architecture and near real-time synchronization.

The model is designed to:
- keep the backend as the authoritative source of truth,
- support private and shared task lists,
- enforce role-based access control on shared resources,
- enable conflict-aware concurrent updates,
- provide a simple but meaningful change history for traceability and thesis verification.

It is written to be readable by humans and reusable by LLM-assisted documentation and implementation workflows.

## 2. Modeling Assumptions
- Persistence follows a relational model (PostgreSQL-style concepts), while remaining implementation-neutral.
- Backend services enforce validation, authorization, and business rules before any state mutation.
- Real-time synchronization is transport-level (for example WebSocket), but data consistency is defined at the database and backend logic level.
- MVP roles are limited to `owner` and `collaborator`.
- Conflict handling is explicit and deterministic at MVP level (for example stale write rejection or last-write-wins policy).
- Change history is append-only and primarily intended for auditability and technical analysis, not full event sourcing.
- Optional features (offline-first synchronization, advanced merge logic, notifications) are out of MVP unless explicitly added later.

## 3. Main Entities Overview

| Entity | Purpose |
| --- | --- |
| `User` | Represents an authenticated system identity and account metadata. |
| `List` | Represents a private or shared container of tasks. |
| `Task` | Represents a single actionable item belonging to one list. |
| `ListMember` | Represents user-to-list sharing relation and access role. |
| `ChangeLog` | Represents append-only history of important mutations for traceability. |

## 4. Compact Entity-Relationship Summary (ASCII)
```text
User (1) --------< owns >-------- (N) List
User (N) ----< membership >---- (N) List   via ListMember(role)
List (1) --------< contains >---- (N) Task
User (1) --------< updates >----- (N) Task   [last_updated_by]
List (1) --------< has >---------- (N) ChangeLog
User (1) --------< performs >----- (N) ChangeLog
Task/List (1) ---< referenced by > (N) ChangeLog [entity_type, entity_id]
```

## 5. Entity Specifications

### 5.1 `User`
#### Purpose
Stores identity and authentication-related account data used by authorization and ownership logic.

#### Key attributes (conceptual types)
- `id` (`uuid`)
- `email` (`string`, normalized)
- `password_hash` (`string`)
- `display_name` (`string`)
- `created_at` (`timestamp with timezone`)
- `updated_at` (`timestamp with timezone`)

#### Constraints
- `id` is primary key.
- `email` is required and globally unique.
- `password_hash` is required and never stores plaintext.
- `display_name` length is bounded by UI/API validation.
- `created_at` and `updated_at` are required.

#### Important indexes
- unique index on `email`.
- optional index on `created_at` for administrative/statistical queries.

#### Security/consistency notes
- `password_hash` must be produced by a strong one-way algorithm (Argon2 or bcrypt).
- Authentication decisions are backend-only; no trust in client-provided identity claims without token verification.

---

### 5.2 `List`
#### Purpose
Represents a task collection owned by one user, with optional sharing through `ListMember`.

#### Key attributes (conceptual types)
- `id` (`uuid`)
- `owner_id` (`uuid`, FK to `User.id`)
- `name` (`string`)
- `visibility_type` (`enum`: `private`, `shared`)
- `version` (`integer` or `bigint`)
- `created_at` (`timestamp with timezone`)
- `updated_at` (`timestamp with timezone`)

#### Constraints
- `id` is primary key.
- `owner_id` is required.
- `name` is required and length-bounded.
- `visibility_type` must be one of supported MVP values.
- `version` is required, non-negative, incremented on accepted list-level mutations.
- `owner_id` cannot be null even for shared lists.

#### Important indexes
- index on `owner_id` (owner dashboards, ownership checks).
- composite index on `(owner_id, updated_at DESC)` (recent lists by owner).
- index on `updated_at` (synchronization and recent activity retrieval).

#### Security/consistency notes
- Ownership is immutable unless explicit transfer logic is introduced (not required for MVP).
- Sharing status (`visibility_type`) does not bypass role checks; backend must still authorize every action.

---

### 5.3 `Task`
#### Purpose
Stores actionable work items belonging to a specific list and participating in synchronization/conflict rules.

#### Key attributes (conceptual types)
- `id` (`uuid`)
- `list_id` (`uuid`, FK to `List.id`)
- `title` (`string`)
- `description` (`text`, nullable)
- `status` (`enum`, e.g. `todo`, `in_progress`, `done`)
- `priority` (`enum` or `smallint`, optional)
- `position` (`integer`, ordering within list)
- `due_date` (`timestamp with timezone`, nullable)
- `version` (`integer` or `bigint`)
- `last_updated_by` (`uuid`, FK to `User.id`)
- `created_at` (`timestamp with timezone`)
- `updated_at` (`timestamp with timezone`)

#### Constraints
- `id` is primary key.
- `list_id` is required.
- `title` is required and length-bounded.
- `position` is non-negative.
- `version` is required and incremented for each accepted mutation.
- `updated_at >= created_at`.
- `last_updated_by` is required for auditability of write operations.

#### Important indexes
- index on `list_id` (load tasks for list).
- composite index on `(list_id, position)` (ordered task retrieval).
- composite index on `(list_id, updated_at DESC)` (sync refresh).
- optional index on `(list_id, status)` (status-based list views).

#### Security/consistency notes
- A task can only be modified by users authorized for its parent list.
- Conflict checks use `version` and/or `updated_at` compared with client-provided state marker.

---

### 5.4 `ListMember`
#### Purpose
Defines sharing and access control by mapping users to lists with an explicit role.

#### Key attributes (conceptual types)
- `list_id` (`uuid`, FK to `List.id`)
- `user_id` (`uuid`, FK to `User.id`)
- `role` (`enum`: `owner`, `collaborator`)
- `granted_by` (`uuid`, FK to `User.id`)
- `created_at` (`timestamp with timezone`)

#### Constraints
- primary key can be composite (`list_id`, `user_id`) or surrogate + unique pair.
- exactly one membership row per user-list pair.
- `role` restricted to MVP role set.
- `granted_by` is required for traceability.
- owner of a list must always have effective owner permissions (through ownership field and/or membership representation).

#### Important indexes
- unique index on `(list_id, user_id)`.
- index on `user_id` (lists shared with user).
- index on `(list_id, role)` (permission checks, membership views).

#### Security/consistency notes
- Membership changes are owner-only operations.
- Authorization checks should derive permissions from backend-owned membership data, never from client-side role hints.

---

### 5.5 `ChangeLog`
#### Purpose
Records append-only mutation history for traceability, conflict analysis, and thesis evidence.

#### Key attributes (conceptual types)
- `id` (`uuid`)
- `list_id` (`uuid`, FK to `List.id`, **nullable**; see deletion rule below)
- `actor_user_id` (`uuid`, FK to `User.id`)
- `entity_type` (`enum`: `list`, `task`, `membership`)
- `entity_id` (`uuid`)
- `action` (`enum`, e.g. `create`, `update`, `delete`, `share`, `unshare`)
- `before_snapshot` (`json`, nullable, summarized previous state)
- `after_snapshot` (`json`, nullable, summarized new state)
- `client_version` (`integer`, nullable)
- `server_version` (`integer`, nullable)
- `conflict_flag` (`boolean`, default `false`)
- `created_at` (`timestamp with timezone`)

#### Constraints
- `id` is primary key.
- `actor_user_id`, `entity_type`, `entity_id`, `action`, `created_at` are required.
- `list_id` is nullable so that audit entries for deleted lists are preserved.
  - The FK to `List.id` uses `ON DELETE SET NULL` instead of `CASCADE`.
  - Before a list is hard-deleted, a tombstone row (`entity_type = 'list'`, `action = 'delete'`, `entity_id = <list id>`, `before_snapshot` summarizing the list) is inserted in the same transaction. After the cascade-set-null this row identifies the deleted list via `entity_id`.
- records are append-only (no updates/deletes in normal flow).
- `before_snapshot` and `after_snapshot` can be partial summaries for MVP to control storage size.

#### Important indexes
- composite index on `(list_id, created_at DESC)` (history timeline per list).
- index on `(entity_type, entity_id)` (entity-specific history).
- index on `actor_user_id` (audit by actor).
- optional partial index on `conflict_flag = true` (conflict analysis).

#### Security/consistency notes
- ChangeLog entries should be written in the same transaction as the corresponding state change where feasible.
- History read access should follow the same list authorization rules as live data access.

## 6. Most Important Fields by Entity

| Entity | Most important fields |
| --- | --- |
| `User` | `id`, `email`, `password_hash`, `created_at`, `updated_at` |
| `List` | `id`, `owner_id`, `name`, `visibility_type`, `version`, `updated_at` |
| `Task` | `id`, `list_id`, `title`, `status`, `position`, `version`, `last_updated_by`, `updated_at` |
| `ListMember` | `list_id`, `user_id`, `role`, `granted_by`, `created_at` |
| `ChangeLog` | `id`, `list_id`, `actor_user_id`, `entity_type`, `entity_id`, `action`, `server_version`, `conflict_flag`, `created_at` |

## 7. Relationships Between Entities
- `User` 1:N `List` through `List.owner_id`.
- `List` 1:N `Task` through `Task.list_id`.
- `User` N:M `List` through `ListMember`.
- `List` 1:N `ChangeLog` through `ChangeLog.list_id`.
- `User` 1:N `ChangeLog` through `ChangeLog.actor_user_id`.
- `Task` and `ListMember` changes are referenced in `ChangeLog` via (`entity_type`, `entity_id`).

## 8. Cardinality Summary
- One user owns many lists; each list has exactly one owner.
- One list contains many tasks; each task belongs to exactly one list.
- One list has many members; one user can be member of many lists.
- One list has many change log entries; each entry belongs to exactly one list.
- One user can produce many change log entries; each entry has exactly one actor.

## 9. Access-Control-Related Data Rules
- All reads and writes to `List`, `Task`, and `ChangeLog` require authenticated identity.
- Access to list-scoped data is granted if user is list owner or has `ListMember` row with valid role.
- Only owner can add/remove members or change member roles in MVP scope.
- Collaborator permissions are scoped to list/task collaboration actions; owner-only boundaries remain explicit.
- `ListMember` is the canonical share/role source; no permission decision depends on frontend-only data.
- Authorization checks must run in backend for both REST and real-time channels.

## 10. Synchronization-Related Data Rules
- Backend acceptance time defines canonical mutation order.
- `version` and `updated_at` on mutable entities (`List`, `Task`) support state convergence and stale-write detection.
- Sync events should include enough metadata to identify list, entity, and resulting canonical version.
- Reconnected clients refresh list/task state by current backend snapshot, then resume incremental events.
- Event consumers treat backend payloads as canonical even if local optimistic state differs.

## 11. Conflict-Handling-Related Fields
Primary fields used for MVP conflict handling:
- `Task.version` and `List.version` for optimistic concurrency checks.
- `Task.updated_at` / `List.updated_at` for deterministic ordering and client refresh logic.
- `ChangeLog.client_version` and `ChangeLog.server_version` to record mismatch context.
- `ChangeLog.conflict_flag` to mark conflict-related events.

MVP-compatible strategy:
- client sends known entity version with mutation request,
- backend compares against persisted version,
- stale writes are rejected or resolved by predefined deterministic policy,
- final accepted state is persisted, logged, and broadcast.

## 12. Change History / Audit Design
- History is represented by append-only `ChangeLog`.
- Logged actions include at minimum create/update/delete/share/unshare and conflict outcomes.
- `before_snapshot`/`after_snapshot` can store concise JSON summaries to balance auditability and complexity.
- Every log entry includes actor, entity reference, and timestamp.
- For strong consistency, write domain mutation and corresponding log entry in one transaction where feasible.
- History retrieval is list-scoped and authorization-protected.

## 13. Integrity Constraints
- Foreign keys enforce valid ownership and containment (`owner_id`, `list_id`, membership links, actor links).
- Unique constraints prevent duplicate email and duplicate list membership pairs.
- Enumerated domains constrain roles and key status/action values.
- Required timestamps support chronological analysis and synchronization.
- Version fields must monotonically increase per entity on accepted writes.
- Deletion behavior should be explicit:
  - if hard delete is used in MVP, dependent rows must follow safe FK strategy (`CASCADE` or restricted deletes with ordered cleanup),
  - if soft delete is introduced later, it must be explicitly documented as optional scope extension.
- MVP list-deletion rule (preserve audit trail):
  - `lists` is hard-deleted; `tasks` and `list_members` cascade away with it.
  - `change_logs.list_id` is nullable and references `lists(id) ON DELETE SET NULL` so audit history is never erased by list deletion.
  - Each list-delete operation writes a final `change_logs` tombstone row (`entity_type = 'list'`, `action = 'delete'`, with a `before_snapshot` summarizing the list) in the same transaction as the delete itself.

## 14. Suggested Database Normalization / Design Rationale
- Model targets approximately 3NF for core entities:
  - identity data in `User`,
  - list metadata in `List`,
  - task state in `Task`,
  - sharing relation in `ListMember`,
  - history in `ChangeLog`.
- N:M collaboration is normalized via `ListMember` instead of duplicated role arrays in `List`.
- Change history is separated from live state to keep operational tables concise and update-friendly.
- Controlled denormalization is limited to audit snapshots (`before_snapshot`/`after_snapshot`) for traceability.

Rationale for thesis MVP:
- keeps design clear and explainable,
- supports strict backend authorization checks,
- supports synchronization metadata without overengineering.

## 15. Performance-Related Design Considerations
- Index list/task membership paths used by core UI and authorization checks (`owner_id`, `list_id`, `user_id`).
- Use list-scoped indexes with timestamps for recent updates and sync refresh.
- Keep `ChangeLog` queries efficient through `(list_id, created_at)` index and pagination.
- Avoid oversized audit payloads in MVP; store summarized snapshots unless full diffs are required.
- Use transaction boundaries only where consistency requires them (mutation + log write), to limit lock duration.
- For high-frequency sync, prefer lightweight event payloads that reference canonical persisted state/version.

## 16. Risks and Trade-Offs in the Proposed Model
- **Simple conflict policy vs collaborative UX quality**: deterministic MVP handling is easier to implement/test but less user-friendly than advanced merging.
- **Audit detail vs storage/query cost**: richer `ChangeLog` snapshots improve traceability but increase storage and indexing overhead.
- **Strict relational integrity vs schema flexibility**: strong constraints improve correctness but require careful migration discipline.
- **Single-role MVP simplicity vs permission granularity**: `owner`/`collaborator` is clear for thesis scope but may be insufficient for larger products.
- **Transactional logging consistency vs throughput**: writing logs in same transaction strengthens audit correctness but adds write overhead.

## 17. How the Model Supports Thesis Engineering Goals
### Synchronization, access control, security, conflict handling, traceability
- **Synchronization**: entity `version` + `updated_at` provide deterministic backend state progression and client convergence points.
- **Access control**: `ListMember` + `List.owner_id` define explicit, backend-verifiable permissions for shared lists.
- **Security**: `User` stores hardened authentication material (`password_hash`) and supports strict identity-based authorization.
- **Conflict handling**: versioned entities and conflict metadata in `ChangeLog` support detection and analysis of concurrent writes.
- **Traceability of changes**: append-only `ChangeLog` captures actor, action, target entity, and timestamp for audit and thesis evidence.

## 18. Data Model Decisions Summary
- Selected five core entities: `User`, `List`, `Task`, `ListMember`, `ChangeLog`.
- Kept backend-authoritative consistency model with explicit version metadata.
- Implemented sharing through normalized membership relation with MVP roles (`owner`, `collaborator`).
- Added lightweight but meaningful audit trail via append-only `ChangeLog`.
- Balanced implementation realism and thesis depth by avoiding enterprise-only mechanisms in MVP.

## 19. Open Questions / To Be Confirmed
- Final MVP conflict policy choice: strict stale-write rejection vs last-write-wins.
- Exact permission matrix for collaborator actions (for example list rename, member visibility, task reorder rights).
- Required audit snapshot depth in `ChangeLog` (minimal summary vs broader field-level details).
- Deletion strategy for MVP (`hard delete` with FK cascades/restrictions vs explicitly scoped soft delete).
- Concrete status/priority enum sets for tasks and whether they must be fixed in the thesis text.
