# Documentation

Back to the [architecture overview](../../ARCHITECTURE.md) · [glossary](../../GLOSSARY.md)

How this project's architecture, decisions and vocabulary are written down.

## Overview, then one doc per layer

- `ARCHITECTURE.md` at the root is the overview every session reads. It holds the global architecture (a diagram plus a few bullets of hard rules), the folder structure, the dependency directions between modules, what the owner decides, and the "Revisit later" list.
- It starts with a "Where to read next" table: one row per layer doc in `docs/architecture/`, saying when to read it.
- Before writing or changing code, the agent reads `ARCHITECTURE.md`, then the layer doc for each layer the change touches.
- Each layer doc starts with a one-line link back to the overview and the glossary, as this one does.
- A convention may end with its **convention ids** in plain text, for example `(Convention id: universal.docs.same-change.)`. They record where the convention came from when it was chosen. They point at nothing, and the convention never depends on them. A new convention needs none.

**Why:** it keeps the context an agent must load small and targeted. The overview stays readable because the details live elsewhere.

**Enforcement:** agent instructions in `AGENTS.md`. (Convention id: universal.docs.overview-and-layer-docs.)

## Docs link to code, never copy it

- A convention doc links to the code that implements it (a canonical example file, a helper) instead of copying the code.
- A block describing code that doesn't exist yet is marked **Intent:**. The change that builds the code replaces the block with a link.

Example: before the scaffold exists, a layer doc may say "**Intent:** every route validates its input with a schema." Once the first route exists, the line becomes "Every route validates its input with a schema, see `<link to the route file>`."

**Why:** copied code drifts away from the real code, and then the docs teach the wrong thing.

**Enforcement:** partly, through the Markdown link check below, which fails on a relative link to a missing file or heading. Copying code isn't checked. (Convention id: universal.docs.link-dont-copy.)

## Update the doc in the same change

When an approved change alters a convention, the same change also updates the doc that states it.

**Why:** docs that lag behind the code stop being trusted, and agents then follow stale rules.

**Enforcement:** review only. (Convention id: universal.docs.same-change.)

## Check Markdown links in lint

Lint checks every relative Markdown link, both to files and to headings, across all non-ignored Markdown files. A broken link fails lint, and therefore fails "done". The tool is `remark-validate-links`, run by `pnpm lint:docs` as part of `pnpm lint` (see [Tooling](tooling.md#markdown-link-check)).

**Why:** docs built on links need those links checked, or they silently rot.

**Enforcement:** `pnpm lint`. (Convention ids: universal.docs.link-check, typescript.tooling.remark-link-check.)

## ADRs

- An ADR records a decision only when all three are true: it is **hard to reverse**, it would be **surprising without context**, and it is the result of a **real trade-off**. Anything else goes in the relevant doc, or nowhere.
- Files are `docs/adr/NNNN-<decision-slug>.md`, numbered in sequence. Create `docs/adr/` with the first ADR.
- The title states the decision, not the topic: "Projects are stored in SQLite", not "Storage".
- Then comes one paragraph: what was decided, the alternatives considered, and why this one won.
- Then comes a mandatory `## Consequences` section: the rules that follow from the decision, as bullets an agent can apply.
- A superseding ADR says which one it supersedes, and the old one gets a line linking forward to it.
- The architecture docs cite the ADR next to each rule it produces.

Example shape:

```markdown
# Projects are stored in SQLite

We store Projects in one SQLite file because … We considered browser storage (rejected: …) and a hosted database (rejected: …).

## Consequences

- Every read and write of a Project goes through …
```

**Why:** short ADRs actually get written. The Consequences section turns a decision into rules an agent can follow.

**Enforcement:** none: review only. (Convention id: universal.docs.adr-format.)

## Glossary

- There is one `GLOSSARY.md` at the root, grouped by theme. Each term is **bold**, followed by a short definition and an `_Avoid_:` line listing synonyms not to use.
- The glossary holds domain terms only, never implementation details.
- Code, docs, issues and tests use the glossary's terms. Folder names follow the glossary's nouns. Their form is set in [Code conventions](code-conventions.md#one-file-naming-convention-documented-and-enforced): kebab-case, plural except for a mode.
- A new domain term goes into the glossary in the same change that introduces it.
- Any output (an issue, a proposal, a doc) that contradicts an ADR says so explicitly.

**Why:** one vocabulary shared by the owner, the agent and the code. A synonym in the code is a second concept to anyone reading it.

**Enforcement:** none: review only. (Convention id: universal.docs.glossary, adapted: folder casing is left to the naming conventions.)

## "Revisit later" list

`ARCHITECTURE.md` keeps a "Revisit later" list. It holds the decisions taken provisionally (trials, known limits, deferred features), each with the trigger that should reopen it, such as "once a few real features exist" or "the first ticket that needs one". Trials are labelled as trials, with their fallback, for example "Trial: … If too costly, the fallback is …".

**Why:** provisional choices stay visible without blocking progress on them.

**Enforcement:** none: review only. (Convention id: universal.docs.revisit-later.)
