# Thesis Schedule

## Purpose
This is an indicative thesis schedule for the project:

**Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms**

It is designed for thesis execution, not just app development. That means the schedule prioritizes:
- engineering analysis,
- architecture,
- documentation,
- implementation of the MVP,
- testing,
- preparation of the final written materials.

## Planning Assumptions
- The schedule is organized as a 16-week plan.
- It assumes regular progress alongside studies or part-time work.
- Documentation is created continuously, not only at the end.
- Optional features are attempted only after the MVP and core documentation are stable.

## Milestones Overview
- `M1`: topic framing and requirements approved
- `M2`: architecture and data model ready
- `M3`: authentication and core backend complete
- `M4`: frontend MVP complete
- `M5`: real-time synchronization and conflict handling complete
- `M6`: testing and measurements complete
- `M7`: final thesis documentation package complete

## 16-Week Plan

| Week | Main Focus | Detailed Tasks | Deliverables |
| --- | --- | --- | --- |
| 1 | Topic framing | Finalize problem statement, confirm thesis scope, collect supervisor notes, review university template, define MVP and optional features | Approved project direction, initial notes |
| 2 | Requirements | Write engineering problem, use scenarios, functional requirements, non-functional requirements, success criteria, initial risks | Requirements draft |
| 3 | Architecture | Design high-level architecture, define frontend/backend/database responsibilities, define communication model, identify trust boundaries | Architecture draft, first architecture diagram |
| 4 | Data and API design | Prepare entity model, list relationships, define roles, outline API endpoints, define synchronization events, choose conflict strategy | Data model draft, ER diagram, API outline |
| 5 | Backend foundation | Set up backend project, database connection, migrations, environment configuration, logging, validation base, error handling base | Running backend skeleton |
| 6 | Authentication and authorization | Implement registration, login, password hashing, JWT handling, protected routes, role middleware | Auth module complete |
| 7 | Core domain backend | Implement lists, tasks, sharing model, change log storage, role-based access enforcement | CRUD backend for MVP |
| 8 | Frontend foundation | Set up frontend app, routing, auth pages, layout, API client, session handling | Running frontend skeleton |
| 9 | Core frontend flows | Implement dashboard, list views, task views, create/edit/delete flows, access-aware UI behavior | End-to-end private list flow |
| 10 | Shared collaboration | Implement sharing UI, collaborator access, history view basics, state refresh handling | Shared list MVP |
| 11 | Real-time synchronization | Implement WebSocket connection, subscription flow, update broadcasting, reconnect behavior | Real-time sync working |
| 12 | Concurrent editing | Implement version/timestamp checks, stale update handling, user feedback for conflicts, finalize conflict logging | Conflict handling MVP |
| 13 | Testing | Write API tests, authorization tests, synchronization tests, negative tests, fix high-priority defects | Test suite baseline |
| 14 | Performance verification | Run basic API and load tests, measure key responses, document results and bottlenecks | Performance notes, test evidence |
| 15 | Thesis documentation | Write implementation chapter, technology justification, competition analysis, results summary, conclusions, future work | Near-final documentation set |
| 16 | Finalization | Improve diagrams, clean code, verify consistency between system and documentation, prepare demo and final submission package | Final project package |

## Workstreams By Area

### 1. Analysis and Documentation
Should start immediately and continue every week.

Recurring tasks:
- update requirement notes,
- refine diagrams,
- record technical decisions,
- maintain bibliography and source list,
- keep screenshots and evidence for later writing.

### 2. Implementation
Should follow this order:
1. backend foundation,
2. authentication and authorization,
3. lists and tasks,
4. sharing and roles,
5. real-time synchronization,
6. conflict handling,
7. frontend refinement.

### 3. Verification
Should not be postponed to the last week.

Verification should cover:
- API correctness,
- permission correctness,
- real-time behavior,
- conflict scenarios,
- basic load behavior,
- final manual demo scenarios.

## Supervisor Checkpoints
Recommended review points with the supervisor:

| Checkpoint | Best Time | What To Show |
| --- | --- | --- |
| C1 | End of week 2 | engineering problem, scope, requirements |
| C2 | End of week 4 | architecture, data model, API outline |
| C3 | End of week 7 | backend MVP progress, security model |
| C4 | End of week 10 | frontend MVP, sharing flow |
| C5 | End of week 12 | real-time synchronization and conflict handling |
| C6 | End of week 14 | test evidence and performance observations |
| C7 | End of week 16 | final documentation and demo readiness |

## Documentation Outputs By Phase

| Phase | Documents To Maintain |
| --- | --- |
| Weeks 1-2 | problem statement, requirements, use scenarios |
| Weeks 3-4 | architecture document, ER diagram, API outline |
| Weeks 5-7 | implementation notes for auth, roles, validation |
| Weeks 8-10 | UI flow descriptions, screenshots, integration notes |
| Weeks 11-12 | synchronization model, conflict handling description |
| Weeks 13-14 | test plan, test results, performance notes |
| Weeks 15-16 | conclusions, future work, final polish |

## Priority Rules
If time becomes limited, keep this order of priority:
1. architecture and technical documentation,
2. authentication and authorization,
3. private and shared lists,
4. real-time synchronization,
5. conflict handling,
6. testing and performance verification,
7. optional features.

## Definition of "MVP Complete"
The MVP should be considered complete only when all of the following are true:
- users can register and log in,
- a user can create a private list,
- an owner can share a list with another user,
- a collaborator can work according to assigned permissions,
- updates are synchronized in near real time,
- the system stores a simple change history,
- at least a basic concurrent editing scenario is handled,
- basic API tests exist,
- the architecture and implementation are documented.

## Buffer Recommendations
Reserve contingency time for:
- debugging synchronization bugs,
- adjusting the data model,
- refining permissions,
- updating diagrams,
- rewriting weak parts of the documentation.

A practical rule is to keep at least 10 to 15 percent of the total time uncommitted.

## Optional Extension Window
Only begin optional features if:
- the MVP is stable,
- test evidence exists,
- documentation is up to date,
- the supervisor agrees that the core engineering scope is already sufficient.

Recommended optional order:
1. notifications,
2. offline mode with reconnect synchronization,
3. productivity analytics.

## Final Submission Checklist
- [ ] requirements are consistent with implementation
- [ ] architecture diagram matches the real system
- [ ] data model matches the database
- [ ] security model is described
- [ ] synchronization flow is described
- [ ] tests are documented
- [ ] conclusions and future work are written
- [ ] screenshots and diagrams are captioned
- [ ] bibliography is complete
