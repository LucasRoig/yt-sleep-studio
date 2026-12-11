# Architecture

The overview every session reads before writing or changing code. Domain terms are defined in [GLOSSARY.md](GLOSSARY.md). Hard-to-reverse decisions live in `docs/adr/`.

## Where to read next

Read this file first. Then read the layer doc for each layer your change touches.

| Doc                                                       | Read it when                                                                                                |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [Documentation](docs/architecture/documentation.md)       | you write or change any doc: this file, a layer doc, an ADR, the glossary                                   |
| [Code conventions](docs/architecture/code-conventions.md) | you write any code: naming, types, sharing, external effects, configuration, logging, startup, dependencies |
| [Frontend](docs/architecture/frontend.md)                 | you touch routes, screens, UI state, the data repo cache, error display, forms or the UI kit                |
| [Storage](docs/architecture/storage.md)                   | you touch the storage module, the Project file format, or anything that reads or saves a Project            |
| [Testing](docs/architecture/testing.md)                   | you write or change tests, or the Edit rules                                                                |
| [Tooling](docs/architecture/tooling.md)                   | you add a dependency, change a command, or touch the Biome, TypeScript or formatter config                  |
| [Reference code](docs/architecture/reference-code.md)     | you build the scaffold (temporary)                                                                          |

Each layer gets its own doc under `docs/architecture/` once its stack is decided. Add a row here when one is created.

## Global architecture

```
 Browser (desktop: Studio + Player, phone: Player)
 ┌──────────────────────────────────────────────┐
 │ static single-page app, from GitHub Pages     │
 │   screens ── storage module ──────────────────┼──► GitHub REST API ──► private data repo (Projects)
 │      └────── YouTube module ──────────────────┼──► YouTube embedded player
 └──────────────────────────────────────────────┘
```

- **No server of our own.** The app is static files on GitHub Pages, and the Studio and the Player are one app. ([ADR 0001](docs/adr/0001-static-site-with-projects-in-a-private-github-repo.md))
- **Projects live in a private GitHub repo, the data repo.** Only the storage module calls GitHub's API. ([ADR 0001](docs/adr/0001-static-site-with-projects-in-a-private-github-repo.md))
- **A token is the only access control.** Each device holds a fine-grained token limited to the data repo, kept in local storage with the data repo's owner and name, both entered at runtime. Without them, the app shows nothing. ([ADR 0001](docs/adr/0001-static-site-with-projects-in-a-private-github-repo.md))
- **Each Project is one JSON file,** `projects/<project-id>.json`, upgraded from older formats when read. See [Storage](docs/architecture/storage.md). ([ADR 0003](docs/adr/0003-one-json-file-per-project-upgraded-when-read.md))
- **Hash routing.** URLs look like `#/play/<project-id>`. ([ADR 0001](docs/adr/0001-static-site-with-projects-in-a-private-github-repo.md))
- **One user, no offline mode, no AI.**
- **Edit rules are pure functions,** independent of the UI, the player and storage. See [Testing](docs/architecture/testing.md).
- **TypeScript in one package,** with pnpm, Biome and Vitest. See [Tooling](docs/architecture/tooling.md).
- **React 19 on Vite,** with React Router in data mode, TanStack Query and Form, Tailwind and a UI kit copied from shadcn. See [Frontend](docs/architecture/frontend.md). ([ADR 0004](docs/adr/0004-react-router-in-data-mode-with-hash-history.md), [ADR 0005](docs/adr/0005-ui-kit-components-copied-from-shadcn-then-owned.md))
- **Foreseeable failures are values,** returned with neverthrow, never thrown. ([ADR 0002](docs/adr/0002-foreseeable-failures-are-values-with-neverthrow.md))

## Folder structure

One package, with all the code in one flat `src/`. Folders are named after glossary nouns, kebab-case: plural for things there are many of, singular for a mode (see [Code conventions](docs/architecture/code-conventions.md#one-file-naming-convention-documented-and-enforced)).

```
index.html
vite.config.ts        Vite, and Vitest's config
src/
  main.tsx            entry point: the fixed startup order
  app-root.tsx        composition root: QueryClient, storage and YouTube modules, router
  services.tsx        the storage and YouTube contexts, useStorage() and useYouTube()
  router.tsx          the hash route table
  urls.ts             URL builders, such as playUrl(projectId)
  queries.ts          query options for every read
  config.ts           build-time configuration, parsed once
  logger.ts           LogTape setup
  styles.css          Tailwind and the theme tokens
  routes/             thin route files, one per URL, plus the shell layout route
  shell/              app chrome: layout, error panel, notifications, "connect this device" prompt
  library/            the Library's screens and components
  studio/             the Studio's screens and domain components
  player/             the Player's screens and components
  ui-kit/             generic components copied from shadcn, cn, form components (flat)
  edits/              Edit types and the pure Edit rules
  projects/           Project types and the Project file module
  storage/            the storage module, its fake, the in-memory GitHub fake
  youtube/            the YouTube module and its fake
  results/            neverthrow helpers
```

Where code goes:

- A screen and the domain components of one mode go in that mode's folder. See [Frontend](docs/architecture/frontend.md#mode-folders-hold-the-screens).
- A rule about Edits that doesn't depend on the UI goes in `edits/`. The Project's shape and file format go in `projects/`.
- Only `storage/` calls GitHub's API or local storage, and only `youtube/` calls the YouTube player. See [Code conventions](docs/architecture/code-conventions.md#each-kind-of-external-effect-goes-through-one-module).
- A generic component with no domain knowledge goes in `ui-kit/`.
- When none of these fits, ask the owner (see [What the owner decides](#what-the-owner-decides)).

## Dependency directions

```
main.tsx → app-root.tsx → router.tsx → routes/ → pages in library/ studio/ player/, shell/
library/ studio/ player/ shell/ → ui-kit/ · queries.ts · urls.ts · services.tsx · edits/ · projects/ · results/
queries.ts · services.tsx → storage/ and youtube/ contracts
storage/ → projects/ → edits/ → results/
youtube/ → results/
```

| Folder                                     | May import                                                                         | Must not import                                                                                                                                                                                          |
| ------------------------------------------ | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `results/`                                 | npm packages, its own files                                                        | anything else in `src/`                                                                                                                                                                                  |
| `edits/`                                   | npm packages, its own files, `results/`                                            | React, TanStack, anything else in `src/`                                                                                                                                                                 |
| `projects/`                                | same as `edits/`, plus `edits/`                                                    | React, TanStack, anything else in `src/`                                                                                                                                                                 |
| `storage/`                                 | npm packages, its own files, `projects/`, `edits/`, `results/`, `logger.ts`        | React, TanStack, the UI                                                                                                                                                                                  |
| `youtube/`                                 | npm packages, its own files, `results/`, `logger.ts`                               | React, the UI                                                                                                                                                                                            |
| `ui-kit/`                                  | npm packages, its own files                                                        | anything else in `src/`, TanStack Query                                                                                                                                                                  |
| `library/`, `studio/`, `player/`, `shell/` | the folders above, another mode's non-page files, root files except the ones below | route files, `.page` files of another folder, `router.tsx`, `app-root.tsx`, `main.tsx`, the real storage and YouTube implementations; from `react-router`, anything but `Link`, `NavLink`, `useNavigate` |

- Only `main.tsx` and `app-root.tsx` import the real implementations of the effect modules (`storage/github-storage.ts`, `youtube/youtube-player.ts`). Everything else uses the contracts and the hooks in `services.tsx`.
- Only route files import `.page` files. Nothing imports `main.tsx`.
- Normal code never imports `.fake` or `.test-support` files.

Each row is a Biome import restriction or plugin, listed in [Tooling](docs/architecture/tooling.md#import-restrictions). The lint message says where the code should go instead.

## What the owner decides

The agent never makes the following decisions alone. For each one, it proposes an option with a recommendation and asks the owner:

- creating a package or workspace, and where new code goes when that isn't obvious;
- any extraction of shared code;
- disabling a lint rule (see [Never disable a lint rule](#never-disable-a-lint-rule));
- adding an end-to-end test;
- every stack or convention change, including adding an ADR.

**Why:** these choices are expensive to reverse, or they shape every later feature. The list names concrete triggers so the agent doesn't have to judge how important a change is.

**Enforcement:** agent instructions and review.

The list grows with the project: add an item when a pattern shows up that the owner wants to keep control of. (Convention id: universal.agent.owner-decides, adapted to a general starting list.)

## Working rules

### Done

A change is done when the auto-fixer has run, and then lint, typecheck and test all pass.

1. `pnpm fix`
2. `pnpm lint`
3. `pnpm typecheck`
4. `pnpm test`

- Each step is **one root command**. What each one runs is in [Tooling](docs/architecture/tooling.md#commands). Lint fails on warnings, and it includes the Markdown link check (see [Documentation](docs/architecture/documentation.md#check-markdown-links-in-lint)).
- There is no git hook. The agent runs the commands itself, and `AGENTS.md` names them.

**Why:** a short, fixed checklist that an agent can run without judgement. Having no hook keeps commits fast and removes any reason to bypass hooks.

**Enforcement:** agent instructions. (Convention ids: universal.agent.definition-of-done, typescript.tooling.done-commands.)

### Never disable a lint rule

No lint rule is disabled without the owner's approval, whether in config, in an override or with an inline ignore comment. When the fix is obvious, fix the code. Otherwise, ask. This also covers code copied from elsewhere. If a linter update breaks a rule, fix the code or ask, but don't turn the rule off.

**Why:** lint rules carry the project's conventions. Turning them off silently is how conventions erode.

**Enforcement:** agent instructions and review. (Convention id: universal.agent.never-disable-lint.)

### Keep editing simple

This standing preference applies to every design choice:

- Prefer inferred types over declared ones.
- Weigh every convention by how much it adds to writing a feature.
- Split code into its own file only when something needs it to be separate.

**Why:** this is a one-person tool. A convention that makes each feature heavier to write has to earn its cost.

**Enforcement:** judgement and review. (Convention id: universal.agent.keep-editing-simple.)

## Revisit later

Decisions taken provisionally, each with the trigger that reopens it. Trials are labelled as trials, with their fallback. The format is defined in [Documentation](docs/architecture/documentation.md#revisit-later-list).

- **The "What the owner decides" list is a starting list.** Trigger: a recurring pattern the owner wants to approve case by case.
- **One package, no monorepo.** Trigger: a second deployable, or code that must be shared with another project.
- **No URL-state library.** The only URL state is the Project id, a path param. Trigger: the first piece of state that belongs in the query string, such as a bookmarkable timeline position. Then reconsider nuqs.
- **No React Compiler.** Trigger: re-renders become a real performance problem in the Studio's timeline.
- **No CI and no automated deploy.** The done commands run locally, and nothing publishes the app. `base` is already set to the GitHub Pages path, so `pnpm build` produces what Pages would serve. Trigger: the first time the app is needed on another device (the Player on the phone), or a broken `main` that local checks missed. Then add one GitHub Actions workflow that runs the checks and deploys to Pages.
- **No end-to-end tests.** Vitest covers the Edit rules, the components and the storage module. Nothing yet checks the built app in a real browser. Trigger: a bug ships that only the built app shows (the base path, routing, the bundle), or the YouTube module is real and playback needs checking in a browser. Then reconsider Playwright. (Convention ids: universal.testing.e2e-only-for-seams, universal.testing.e2e-isolated-run and the testing.playwright entries, rejected for now.)
- **The Library reads every Project file, one call each.** Trigger: the Library feels slow to load, or holds about 50 Projects. Then fetch all the files in one GitHub GraphQL query.
