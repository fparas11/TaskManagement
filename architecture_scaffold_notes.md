# Architecture Scaffold Notes

This scaffold is aligned to the canonical documents:

- `requirements.md`
- `architecture.md`
- `data_model.md`

## Implemented as structure now

- Dedicated `backend/` and `frontend/` boundaries.
- Backend route modules for MVP scope: auth, lists, tasks, sharing, history.
- Backend error classes and middleware boundaries for auth/authz/validation/conflict responses.
- Real-time sync gateway boundary and canonical sync event contract.
- Frontend modules for session, API calls, sync event handling, and backend-driven state updates.

## Explicit unresolved decisions (tracked, not ignored)

- Final backend framework and data access implementation details.
- JWT lifetime and refresh policy details.
- Exact collaborator permission matrix.
- Deletion policy details.

Current scaffold uses conservative MVP defaults and leaves implementation TODO markers where those choices must be finalized.
