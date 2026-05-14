# Report Bootstrap Prompt

Use this prompt at the start of a new LLM chat when working on the thesis report or thesis-aligned documentation.

## Standard Prompt

```text
I am writing a university thesis report for the following project:

Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms

Use these files as the primary source of truth:
- `requirements.md`
- `architecture.md`
- `data_model.md`
- `use_cases.md` when relevant

Important working rules:
- Treat the attached files as canonical project documentation.
- Keep the writing consistent with the documented MVP and engineering scope.
- Do not invent implementation details that are not supported by the documentation or code.
- Present the system as an engineering project, not merely as a simple task list app.
- Emphasize architecture, synchronization, access control, security, data consistency, conflict handling, and technical verification.
- Prefer precise academic-technical language over product or marketing language.
- If something is unclear or not yet decided, mark it explicitly instead of fabricating details.

Task:
[PASTE YOUR TASK HERE]

How to work:
- First, identify which parts of the canonical documents are most relevant.
- Then draft the requested thesis content in a clear, formal, human-readable way.
- Keep the content optimized for both human readers and later LLM reuse.
- When helpful, make distinctions between:
  - current MVP implementation,
  - proposed architecture,
  - optional future extensions.
- When finished, summarize:
  - what section was produced,
  - which source documents it relied on,
  - any assumptions or unresolved points.
```

## Short Version

```text
Use `requirements.md`, `architecture.md`, `data_model.md`, and `use_cases.md` when relevant as the canonical project context.

Project title:
Design and implementation of a task management system with client-server architecture, real-time synchronization, and security and access control mechanisms

Rules:
- Write in a thesis-appropriate technical style.
- Stay consistent with the documented MVP and architecture.
- Emphasize engineering aspects: synchronization, security, access control, consistency, and testing.
- Do not invent unsupported implementation facts.
- Flag ambiguities instead of guessing.

Task:
[PASTE YOUR TASK HERE]
```

## When To Add More Context

Add code files when:
- the report section should describe actual implementation details,
- you want the LLM to cite or explain real code behavior,
- you want tighter alignment between report text and implementation.

Add `thesis_schedule.md` only when:
- writing planning-oriented sections,
- describing project phases or milestone progression.

Do not add legacy reference files by default:
- `reference docs/thesis_requirements.md`
- `reference docs/thesis_project_spec.md`

## Chapter-Writing Extension

When writing a formal chapter draft, append this block:

```text
Chapter-writing focus:
- Structure the text with clear sections and subsections.
- Use precise, formal, academic-friendly language.
- Avoid unnecessary repetition across sections.
- Explain not only what the system does, but why the chosen solution is technically justified.
```

## Implementation-Description Extension

When the report section should describe implementation details, append this block:

```text
Implementation-description focus:
- Distinguish clearly between architecture-level decisions and implementation-level details.
- Explain how the implementation realizes the documented requirements.
- Highlight important engineering trade-offs and limitations.
- Mention security, synchronization, and consistency implications where relevant.
```

## Comparative-Analysis Extension

When writing competition analysis or alternative-solution discussion, append this block:

```text
Comparative-analysis focus:
- Compare solutions using engineering criteria, not only end-user features.
- Consider architecture, extensibility, security model, synchronization model, complexity, and implementation effort.
- Keep the comparison relevant to the thesis project goals.
```
