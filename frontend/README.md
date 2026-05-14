# Frontend Scaffold

This folder defines the initial frontend architecture for the thesis MVP.

## Scope of this scaffold

- Establishes clear frontend boundaries: auth session, API client, sync client, feature state.
- Treats backend state and server events as canonical (no frontend authority).
- Leaves optional features (offline-first, advanced merges, notifications) out of baseline.

## Core frontend responsibilities

- Collect user input and call protected REST endpoints.
- Hold authentication token/session in runtime state.
- Subscribe to list-scoped real-time events after authentication.
- Update local state from server-accepted responses/events.
- Recover from conflicts by refreshing canonical backend state.
