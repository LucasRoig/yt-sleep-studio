# AGENTS.md

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues (LucasRoig/yt-sleep-studio) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Before writing code

Read [`ARCHITECTURE.md`](ARCHITECTURE.md), then the layer doc in `docs/architecture/` for each layer your change touches. Use the terms in [`GLOSSARY.md`](GLOSSARY.md).

## Rules

- **Done**: run `pnpm fix`, then `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; all must pass. See [`ARCHITECTURE.md` § Done](ARCHITECTURE.md#done).
- **Never disable a lint rule** without the owner's approval: see [`ARCHITECTURE.md` § Never disable a lint rule](ARCHITECTURE.md#never-disable-a-lint-rule).
- **Ask before** anything on the list in [`ARCHITECTURE.md` § What the owner decides](ARCHITECTURE.md#what-the-owner-decides).
- **Update the doc in the same change** when you alter a convention: see [`docs/architecture/documentation.md`](docs/architecture/documentation.md).
