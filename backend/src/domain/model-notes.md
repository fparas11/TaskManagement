# Domain Model Notes

Maps backend modules to entities in `data_model.md`.

- `User`: handled by `auth`.
- `List`: handled by `lists`.
- `Task`: handled by `tasks`.
- `ListMember`: handled by `sharing`.
- `ChangeLog`: written by mutating modules, queried by `history`.

Concurrency and sync notes:

- Every mutable entity update must process a client-provided version marker.
- Backend accepts/rejects mutation, persists state, appends `ChangeLog`, then publishes sync event.
- Clients apply server responses and events as the source of truth.
