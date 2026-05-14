# Domain Model Notes (Scaffold)

This file maps architecture modules to canonical entities from `data_model.md`.

- `User`: handled by `auth`.
- `List`: handled by `lists`.
- `Task`: handled by `tasks`.
- `ListMember`: handled by `sharing`.
- `ChangeLog`: written by mutating modules, queried by `history`.

Concurrency and sync notes:

- Every mutable entity update must process a client-provided version marker.
- Backend accepts/rejects mutation, persists canonical state, appends `ChangeLog`, then publishes sync event.
- Clients must treat backend event/state as canonical.
