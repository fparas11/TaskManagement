# Thesis Project Specification Archive Note

## Status
This file is retained only as a legacy drafting reference.

It is no longer the main project specification for implementation work.

## Canonical Replacement
The active specification is now distributed across a smaller canonical set:

### `requirements.md`
Use for:
- project scope,
- MVP definition,
- requirements,
- priorities,
- success criteria.

### `architecture.md`
Use for:
- component responsibilities,
- system flows,
- security architecture,
- synchronization design,
- deployment assumptions,
- architectural trade-offs.

### `data_model.md`
Use for:
- entities,
- relationships,
- constraints,
- consistency rules,
- audit and versioning fields.

### `use_cases.md`
Use for:
- actor interactions,
- workflow scenarios,
- role-based behavior,
- synchronization and conflict scenarios from a usage perspective.

## Why This File Was Archived
The original version combined several topics into one large document:
- scope,
- architecture,
- data model,
- scenarios,
- requirements,
- testing,
- risks.

That was useful for early drafting, but less effective for ongoing implementation with an LLM because it duplicated decisions that now have dedicated canonical documents.

## Recommended Usage
Do not use this file as default context for coding chats.

Instead use:
- `requirements.md`
- `architecture.md`
- `data_model.md`

Add `use_cases.md` only when scenario detail is needed.

## Historical Role
This file may still be useful if you want to review the earlier all-in-one thesis framing before preparing the final report.
