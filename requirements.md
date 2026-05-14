# Requirements

## Purpose
This document is the primary source of truth for project scope and system requirements for the thesis project:

**Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms**

It is intended to support both:
- implementation of the application,
- preparation of the thesis report.

This file defines:
- what problem the system solves,
- what is in scope,
- what the system must do,
- what quality constraints it must satisfy,
- what counts as MVP completion.

## How To Use This Document
Use this file as the default entry point in LLM-assisted chats.

For most implementation tasks, pair it with:
- `architecture.md`,
- `data_model.md`.

Use additional documents only when needed:
- `use_cases.md` for workflow-heavy or report-writing tasks,
- `thesis_schedule.md` for planning only.

## Scope Boundaries
This file is authoritative for:
- project framing,
- scope,
- MVP definition,
- functional requirements,
- non-functional requirements,
- success criteria,
- high-level priorities.

This file is not the authority for detailed structure.
Those details belong in:
- `architecture.md` for component design, sync flow, security architecture, and deployment assumptions,
- `data_model.md` for entities, relationships, constraints, indexing, and versioning fields,
- `use_cases.md` for scenario descriptions and actor interactions.

## Engineering Framing
This thesis is not primarily a "task list app."

The core engineering problem is the design and implementation of a distributed client-server system that supports:
- secure authentication,
- role-based access control,
- private and shared resources,
- real-time synchronization across devices,
- handling of concurrent modifications,
- traceability of changes,
- testable and documentable behavior.

The task-management domain is the practical business context used to demonstrate these engineering concerns.

## Project Goal
Build a working prototype of a task management system in which multiple users can securely manage private and shared lists, collaborate in near real time, and interact with a backend that enforces authorization, consistency, and change tracking.

## High-Level Goals
- design a clear client-server architecture,
- implement secure authentication and authorization,
- support private and shared task lists,
- enforce role-based access to shared data,
- provide real-time synchronization between connected clients,
- support a basic and well-documented conflict handling strategy,
- store a simple change history,
- validate the solution through technical testing,
- keep the implementation aligned with thesis documentation needs.

## Proposed System Context
The system is a multi-user application composed of:
- a client interface,
- an application server,
- a relational database,
- a real-time communication channel between client and server.

The backend is the authoritative source of truth for application state.

## In Scope

### Mandatory MVP Scope
- user registration,
- user login,
- authenticated access to protected resources,
- creation of private task lists,
- creation and use of shared task lists,
- role model with at least `owner` and `collaborator`,
- task CRUD operations,
- near real-time synchronization of changes,
- simple change history / version tracking,
- basic API testing,
- basic performance or load-oriented verification.

### Optional Scope
- notifications,
- offline mode with synchronization after reconnect,
- productivity analysis,
- more advanced conflict merge strategies,
- session revocation dashboard,
- advanced administrative tooling.

### Out of Scope for Initial Thesis MVP
- native mobile application,
- complex workflow automation,
- external calendar integrations,
- file attachments,
- advanced analytics beyond basic optional metrics,
- large enterprise administration features.

## Main Actors
- guest user,
- authenticated user,
- list owner,
- collaborator.

## Core Business Objects
The detailed model is defined in `data_model.md`, but the main domain concepts are:
- `User`,
- `List`,
- `Task`,
- `ListMember` / role-sharing relation,
- `ChangeLog`.

## Functional Requirements

### Authentication and Identity
- [x] The system shall allow a new user to register with validated credentials.
- [x] The system shall allow an existing user to log in.
- [x] The system shall identify the currently authenticated user.
- [x] The system shall deny access to protected resources for unauthenticated users.

### List Management
- [x] The system shall allow an authenticated user to create a private list.
- [x] The system shall allow an authorized user to edit or delete a list they own.
- [x] The system shall distinguish between private and shared lists.

### Task Management
- [x] The system shall allow authorized users to create tasks in a list.
- [x] The system shall allow authorized users to edit task properties.
- [x] The system shall allow authorized users to mark tasks as completed or not completed.
- [x] The system shall allow authorized users to delete tasks.
- [x] The system shall persist all accepted task and list changes.

### Sharing and Access Control
- [x] The system shall allow a list owner to share a list with another user.
- [x] The system shall store user-to-list role assignments.
- [x] The system shall enforce role-based permissions on backend operations.
- [x] The system shall ensure that only authorized users can view or modify a shared list.

### Real-Time Synchronization
- [x] The system shall propagate accepted changes to other connected clients in near real time.
- [x] The system shall synchronize changes between multiple devices of the same user when applicable.
- The system shall restore current state after reconnect according to the backend state.
- [x] The system shall ensure that connected clients converge to the server-accepted state.

### Conflict Handling
- [x] The system shall detect potentially conflicting concurrent modifications using versioning, timestamps, or equivalent concurrency metadata.
- [x] The system shall apply a documented conflict resolution policy.
- The system shall return or broadcast the accepted final state after conflict handling.

### Change History and Traceability
- [x] The system shall record a simplified history of important changes.
- [x] The system shall associate changes with user and time context where applicable.
- [x] The system shall provide a way to inspect list-related change history.

### Validation and Error Handling
- [x] The system shall validate input data on the server side.
- [x] The system shall reject invalid, unauthorized, or stale requests in a predictable way.
- [x] The system shall provide responses that allow the client to recover gracefully from common failures.

### Technical Verification
- [x] The system shall support API-level tests for core functionality. (vitest+supertest suite under `backend/tests/`: `auth.test.js`, `lists.test.js`, `tasks.test.js`, `sharing.test.js`.)
- [x] The system shall support tests for authorization rules. (Owner-only PATCH/DELETE 403 cases in `lists.test.js`; non-owner share 403 and outsider/404 cases in `sharing.test.js`; subscribe-list authorization in `sync.test.js`.)
- [x] The system shall support tests for synchronization scenarios. (`sync.test.js`: socket auth rejection, list subscribe access, and `task.updated` event delivery after PATCH.)
- [x] The system shall support at least one basic load or performance verification scenario. (`backend/perf/run-task-load.mjs` via `npm run perf`; results template at `reference docs/perf_results.md`.)

## Non-Functional Requirements

### Security
- Passwords must be stored only as secure hashes.
- Protected endpoints must require valid authentication.
- Authorization must be enforced on the backend, not only in the UI.
- Input data must be validated before business logic is applied.
- The system should reduce exposure to common misuse such as invalid tokens, malformed payloads, and unauthorized resource access.

### Consistency
- The backend must remain the authoritative source of truth.
- Concurrent modifications must follow a documented conflict handling strategy.
- After accepted synchronization events, clients must eventually converge to the same state.
- Persisted data must respect defined integrity constraints.

### Performance
- Typical API operations should respond quickly under normal load.
- Synchronization latency should be low enough to support collaborative work.
- The system should support a meaningful but realistic load test suitable for a thesis prototype.

### Reliability
- Invalid input should not corrupt persistent state.
- The system should recover predictably from client reconnects.
- Failures should be handled in a way that preserves data integrity.

### Maintainability
- The implementation should be modular enough to separate frontend, backend, and data responsibilities.
- Technical decisions should be understandable and documentable.
- The codebase should support iterative extension beyond the MVP.

### Testability
- Core API behavior should be testable without manual UI interaction.
- Authorization and synchronization rules should be testable through repeatable scenarios.
- The system should produce enough evidence to support thesis discussion of correctness and performance.

## Design Priorities
If trade-offs must be made, prioritize in this order:
1. correctness and consistency,
2. security and access control,
3. clear architecture,
4. real-time synchronization,
5. conflict handling,
6. testing and verification,
7. end-user polish,
8. optional features.

## MVP Completion Criteria
The MVP is complete only if all of the following are true:
- users can register and log in,
- a user can create a private list,
- a list owner can share a list with another user,
- a collaborator can access and modify allowed resources according to role rules,
- changes to shared data are synchronized in near real time,
- the system records a simple change history,
- at least one concurrent editing scenario is handled using a documented rule,
- basic API tests exist,
- the implemented solution is consistent with `architecture.md` and `data_model.md`.

## Success Criteria
The project should be considered successful if:
- the MVP works end to end,
- the access-control model is enforced correctly,
- synchronization works for shared lists,
- conflict handling is implemented at a basic but defensible engineering level,
- the core data model supports traceability and consistency,
- testing provides evidence for correctness and basic performance characteristics,
- the implementation can be described clearly in the thesis report.

## Coding Context Pack
For future LLM coding chats, use this default context pack:
- `requirements.md`
- `architecture.md`
- `data_model.md`

Add `use_cases.md` only when:
- implementing a workflow-heavy feature,
- clarifying user behavior,
- writing thesis report sections based on scenarios.

Do not use `thesis_schedule.md` as normal coding context unless the task is about planning.

## Notes For Future Consolidation
These older files are now mainly supporting drafts or thesis-writing references:
- `thesis_requirements.md`
- `thesis_project_spec.md`

They should not be the default context for new coding chats if this file stays up to date.
