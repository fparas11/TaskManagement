# Coding Bootstrap Prompt

Use this prompt at the start of a new LLM chat when working on the application.

## Standard Prompt

```text
I am building a university thesis project application.

Project title:
Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms

Use these files as the primary source of truth:
- `requirements.md`
- `architecture.md`
- `data_model.md`

Important working rules:
- Treat these three files as canonical.
- Do not invent features outside the defined MVP unless you clearly mark them as optional.
- Keep implementation decisions consistent with the documented architecture and data model.
- The backend must be treated as the source of truth.
- Real-time synchronization, authorization, security, and conflict handling are core engineering concerns, not optional extras.
- Prefer simple, defensible engineering decisions over overengineered solutions.
- If you notice ambiguity or inconsistency between the documents, point it out explicitly before implementing.

Task:
[PASTE YOUR TASK HERE]

How to work:
- First, briefly restate your understanding of the task.
- Then identify which parts of `requirements.md`, `architecture.md`, and `data_model.md` are most relevant.
- If needed, propose a short implementation plan.
- Then implement the solution.
- Keep the implementation aligned with the thesis engineering scope.
- When finished, summarize:
  - what you changed,
  - how it matches the requirements,
  - any assumptions,
  - any remaining risks or next steps.
```

## Short Version

```text
Use `requirements.md`, `architecture.md`, and `data_model.md` as the canonical project context.

Project title:
Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms

Rules:
- Stay within the documented MVP unless explicitly told otherwise.
- Keep implementation consistent with the documented architecture and data model.
- Treat the backend as the source of truth.
- Prioritize security, access control, synchronization, and clear engineering decisions.
- Flag ambiguities before implementing.

Task:
[PASTE YOUR TASK HERE]
```

## When To Add More Context

Add `use_cases.md` when:
- the task depends on detailed workflow behavior,
- the task involves actor-specific permissions,
- the task concerns synchronization scenarios from the user perspective.

Add implementation files when:
- you want the LLM to modify existing code,
- you want the LLM to preserve local patterns,
- the task depends on current project structure.

Do not add planning/reference files by default:
- `reference docs/thesis_schedule.md`
- `reference docs/thesis_requirements.md`
- `reference docs/thesis_project_spec.md`

## Feature-Specific Extension

When needed, append this block:

```text
Feature focus:
- Keep the change minimal and scoped.
- Reuse existing patterns if they already fit the documented architecture.
- If the requested feature conflicts with the canonical docs, explain the conflict and propose the smallest valid adjustment.
```

## Thesis-Writing Extension

When using a coding chat to help write report-aligned implementation text, append this block:

```text
Documentation alignment:
- Explain the implementation in a way that can later be reused in the thesis report.
- Highlight architectural, security, synchronization, and data-consistency implications.
- Prefer precise technical language over generic product language.
```
