# Data model

Persistent structure for the collaborative task system. PostgreSQL, relational. The server holds authoritative state; clients never define permissions or final versions.

**Roles (MVP):** `owner`, `collaborator`. **Conflict policy:** reject stale writes using `version` on `lists` and `tasks`.

## Entities

| Entity | Role |
| --- | --- |
| `User` | Account and `password_hash` |
| `List` | Task container; one owner |
| `Task` | Item in one list |
| `ListMember` | User ↔ list with role |
| `ChangeLog` | Append-only audit |

```text
User 1──* List 1──* Task
User *──* List  via ListMember
List 1──* ChangeLog
User 1──* ChangeLog (actor)
```

## User

- `id` (uuid PK), `email` (unique), `password_hash`, `display_name`, `created_at`, `updated_at`
- Email unique; password hashed (bcrypt in implementation)

## List

- `id`, `owner_id` → User, `name`, `visibility_type` (`private` | `shared`), `version`, timestamps
- Owner required; `version` increments on accepted list-level changes
- Indexes: `owner_id`, `(owner_id, updated_at DESC)`

## Task

- `id`, `list_id` → List, `title`, `description`, `status`, `priority`, `position`, `due_date`, `version`, `last_updated_by`, timestamps
- `version` increments on each accepted update
- Indexes: `list_id`, `(list_id, position)`, `(list_id, updated_at DESC)`

## ListMember

- `list_id`, `user_id`, `role` (`owner` | `collaborator`), `granted_by`, `created_at`
- Unique `(list_id, user_id)`; membership changes are owner-only
- Index: `user_id` (lists shared with me)

## ChangeLog

- `id`, `list_id` (nullable after list delete), `actor_user_id`, `entity_type`, `entity_id`, `action`
- `before_snapshot`, `after_snapshot` (JSONB summaries)
- `client_version`, `server_version`, `conflict_flag`, `created_at`
- Append-only; written in the same transaction as the mutation when possible
- Index: `(list_id, created_at DESC)`

**List deletion:** hard-delete list; tasks/members cascade; insert tombstone log row in the same transaction; `change_logs.list_id` → `ON DELETE SET NULL` so old rows remain addressable by `entity_id`.

## Access rules

- Every list/task/history read or write requires a valid user.
- Access if `owner_id = user` or `list_members` row exists.
- Only owner adds/removes members or renames/deletes the list.
- Permissions come from `list_members` and `owner_id` in the database, not from the UI.

## Sync and conflicts

- Accepted write order is whatever the server commits.
- Client sends `version` on PATCH; mismatch → reject (409 in API) and optional `conflict_flag` log.
- Events carry entity id, list id, and new `version` after commit.
- Reconnecting clients refetch list/task data, then apply new events.

## History

- Log actions: create, update, delete, share, unshare, conflicts.
- `GET /api/history/lists/:listId` returns paginated rows; same list access as live data.

## Integrity

- FKs on `owner_id`, `list_id`, `user_id`, `actor_user_id`
- Unique email; unique `(list_id, user_id)` on members
- `version` increases only on successful writes
- Timestamps required; `updated_at >= created_at`

## Design notes

Normalized core tables plus JSONB snapshots for audit. No event-sourcing; logs are for traceability and thesis evidence, not replay. Collaborator matrix is intentionally coarse (two roles). Heavier features (offline queue, merge UI, soft delete) are out of MVP unless added later.

## Resolved implementation choices

- Conflict: **reject-stale-write** (not last-write-wins).
- Collaborator may create/edit/delete tasks; cannot manage members.
- Audit: full before/after JSONB snapshots in `change_logs`.
- List delete: hard delete with tombstone log (see above).
