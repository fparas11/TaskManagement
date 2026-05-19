# Use cases

**Project:** Task management system with client-server architecture, real-time synchronization, and security and access control.

The server holds authoritative state. Clients send mutations over REST; accepted changes are broadcast on Socket.IO.

## Actors

| Actor | Description |
| --- | --- |
| Guest | Register / login only |
| Authenticated user | Own lists and tasks; access shared lists via membership |
| List owner | Full list control; only owner manages sharing |
| Collaborator | View/edit tasks on shared lists; cannot manage members |
| Backend | Auth, validation, persistence, conflicts, events |

## MVP use cases

| ID | Name | Actor |
| --- | --- | --- |
| UC-01 | Register | Guest |
| UC-02 | Login | Guest |
| UC-03 | Create private list | Authenticated user |
| UC-04 | Create task | User / collaborator |
| UC-05 | Edit task | User / collaborator |
| UC-06 | Share list | List owner |
| UC-07 | Open shared list | Collaborator |
| UC-08 | Real-time sync | Backend (after any accepted write) |
| UC-09 | Concurrent edit conflict | Backend |
| UC-10 | View change history | Authorized user (API) |

Optional later: notifications (UC-11), offline sync (UC-12).

## Flows (summary)

### UC-01 Register
Guest submits email, password, name → server validates, bcrypt hash, creates user. Duplicate email → 400.

### UC-02 Login
Guest submits credentials → server verifies hash → JWT. Wrong password → 401.

### UC-03 Create list
Authenticated user sends name → server sets `owner_id`, initial `version` → returns list.

### UC-04 Create task
Authorized user sends task for a list → server checks membership → insert task, log, emit `task.created`.

### UC-05 Edit task
Client sends PATCH with `version` → server checks access and version → update or delegate to UC-09.

### UC-06 Share list
Owner adds `list_members` (`collaborator`) → log → membership event. Non-owner → 403.

### UC-07 View shared list
Collaborator loads list + tasks (versions included) → subscribes to list channel.

### UC-08 Real-time sync
After commit, server emits list-scoped event; subscribers update local state. Disconnect → reconnect + refetch (see S2).

### UC-09 Conflict
Two clients PATCH same task; first commit wins, second gets `409 VERSION_CONFLICT` and `conflict_flag` log. Clients refresh from server state.

### UC-10 History
Authorized GET on `/api/history/lists/:listId` → paginated `change_logs`. UI panel not in current MVP.

## Permissions (MVP)

| Action | Owner | Collaborator |
| --- | --- | --- |
| View list / tasks | Yes | Yes |
| Create / edit / delete tasks | Yes | Yes |
| Share / manage members | Yes | No |
| View history (API) | Yes | Yes |

## Scenarios

**S1 — Live update:** User A edits a task; User B sees the change via socket without reload.

**S2 — Reconnect:** Collaborator offline; owner keeps editing; on reconnect client refetches lists/tasks and resubscribes.

**S3 — Simultaneous edit:** Two PATCHes with the same starting version; one succeeds, one gets 409.

## Out of scope (initial MVP)

Mobile app, calendar integrations, public boards, workflow engine.
