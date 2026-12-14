# Code conventions

Back to the [architecture overview](../../ARCHITECTURE.md) · [glossary](../../GLOSSARY.md)

Rules for all code: naming, types, errors, sharing, external effects, configuration, logging, startup and dependencies. The code is TypeScript in a single package. Each rule says what has to hold and how it is checked here. The tools themselves and their configuration are described in [Tooling](tooling.md).

## Naming and files

### One file naming convention, documented and enforced

- Every file and folder name is **kebab-case**, on each dot-separated part: `apply-edits.ts`, `apply-edits.test.ts`, `storage.fake.ts`.
- Folder names follow the glossary's nouns, kebab-case. A noun is **plural** when it names things there are many of: `projects/`, `edits/`, `volume-changes/`. A **mode** keeps its singular name, since there is one of each: `library/`, `studio/`, `player/`.
- The only exceptions are the ones a framework or a tool imposes. They are listed here.

Exceptions: none. React Router in data mode and Vite impose no file name that breaks kebab-case (`vite.config.ts`, `index.html`).

**Why:** names never need looking up, an agent never has to guess a casing, and names can't collide on case-insensitive filesystems.

**Enforcement:** Biome's `useFilenamingConvention`, set to kebab-case (see [Tooling](tooling.md#lint-rules)). (Convention ids: universal.naming.file-convention, typescript.naming.kebab-case-files.)

### A file's role is visible in its name

A file's role is a dotted suffix before the extension. The list of roles is kept here, not in config, so adding one needs no config change. Lint rules and the test runner target files by role with a glob (`**/*.fake.ts`).

| Suffix | Meaning |
|---|---|
| `.test.ts` / `.test.tsx` | a test, next to the file it tests (see [Testing](testing.md#tests-sit-next-to-their-source)) |
| `.fake.ts` | the fake implementation of the storage module or the YouTube module, used by tests (the storage fake also by `pnpm dev`, see [Configuration](#configuration-is-parsed-once-in-one-module)) |
| `.test-support.ts` / `.test-support.tsx` | code used only by tests that isn't a fake of a module: the helper that renders through the app root, the in-memory GitHub fake |
| `.page.tsx` | a page: the top component of one screen, imported only by its route file (see [Frontend](frontend.md#routes-are-thin-and-screens-dont-know-the-router)) |

A file with no suffix is ordinary source. Adding a role is the owner's call.

Normal code never imports a `.fake` or `.test-support` file. Only tests, fakes and other test-support files do.

**Why:** the role is visible in file lists and search results, and import boundaries can be enforced per role.

**Enforcement:** review, and lint rules that target roles: the `.page` import restriction and the `no-test-code-in-app` plugin (see [Tooling](tooling.md#import-restrictions)). (Convention ids: universal.naming.role-in-name, typescript.naming.role-suffixes, adapted: the project's own starting list.)

### From a name, you can find its file

- A file is named after its main export: `apply-edits.ts` exports `applyEdits`, `cut-editor.tsx` exports `CutEditor`.
- **Named exports only.** A default export is allowed only where a tool or framework requires one, such as a tool's config file.
- A symbol is imported under the same name everywhere.
- **No barrel files:** no `index.ts` that re-exports a folder's files.

Example: the function that applies a Project's Edits at a playback time lives in a file named after it, and every caller imports it under that same name.

**Why:** names stay searchable, and an agent can navigate without a symbol index.

**Enforcement:** review only. Biome's `noDefaultExport` is off because tool config files need default exports. (Convention ids: universal.naming.predictable-lookup, typescript.naming.named-exports.)

### One way to resolve imports: `#src/` across folders, `./` inside one

- An import into another folder of `src/` uses the Node subpath import `#src/`, declared once in `package.json` `imports`: `import { simpleError } from "#src/results/simple-error"`. This includes a file of `src/`'s root importing from a folder.
- A relative import stays in its own folder: `./` and down, never `../`. A nested file that needs a file higher in its own folder uses `#src/<folder>/...` too.
- No tsconfig `paths` and no bundler aliases.

Example: `src/storage/files/read-project.ts` imports `#src/projects/project-file` and `#src/storage/storage`, and `./parse-response` next to it.

**Why:** the compiler, the test runner, the bundler, the linter and the agent all resolve `#src/` the same way without extra config. An import then names its target folder whatever the importing file's depth, so a folder boundary is one lint pattern that holds in nested folders too.

**Enforcement:** the `cross-folder-imports-via-src` Biome plugin bans `../` and, in `src/`'s root, `./<folder>/` (see [Tooling](tooling.md#biome-plugins)). Folder boundaries are lint import restrictions on `#src/` paths (see [Module boundaries are enforced by a tool](#module-boundaries-are-enforced-by-a-tool)). (Convention ids: universal.naming.single-import-resolution, typescript.naming.import-paths, adapted: a single package, and subpath imports from the start so boundaries hold at any depth.)

### One formatter configuration, enforced

- Biome formats all the code, configured once in the root `biome.json`. Markdown is written by hand. An `.editorconfig` covers the basics for every editor.
- The style: 2 spaces, LF line endings, UTF-8, a final newline, 100 columns, double quotes, semicolons, trailing commas everywhere. Biome sorts imports.
- Lint fails on unformatted code, `pnpm fix` formats it, and VS Code formats on save with Biome.
- Formatting is never discussed in review.

**Why:** diffs carry no formatting noise, and agent output matches human output.

**Enforcement:** `pnpm lint`. The settings are in [Tooling](tooling.md#formatting). (Convention ids: universal.naming.enforced-formatting, typescript.naming.formatting.)

## Types

### Use the strictest type checking available

- TypeScript runs with `strict` and `noUncheckedIndexedAccess`, so a possibly-missing array or record entry must be handled.
- One `tsconfig.json` at the root covers the whole codebase. Its options are in [Tooling](tooling.md#typescript).
- Type checking is its own command, `pnpm typecheck`, and is part of [Done](../../ARCHITECTURE.md#done).

**Why:** the type checker is the cheapest reviewer, and strict mode catches what review misses.

**Enforcement:** `pnpm typecheck`. (Convention ids: universal.types.strictest-checking, typescript.types.strict-tsconfig, adapted: one config file, no shared config package.)

### Make illegal states unrepresentable

- A value that can be in several states is a discriminated union, and each state carries only its own data.
- Optional fields are only for data that is truly independent of every state. When unsure, ask the owner.
- The tag field is always named **`kind`**, with no exception. Tag values are string literals.
- A persisted list of tags is an `as const` array, and its type is derived from it. Unions that aren't persisted, such as errors, are declared inline.
- No TypeScript `enum`.
- Raw stored shapes are parsed into these types at the boundary and never travel further (see [Stored Project files are parsed, never trusted](#stored-project-files-are-parsed-never-trusted)).

Example: an Edit is either a Cut or a Volume change, tagged by `kind`. A Fade exists only on a Volume change, so it is a field of the Volume change state and never an optional field shared by every Edit.

```ts
export const EDIT_KINDS = ["cut", "volume-change"] as const;
export type EditKind = (typeof EDIT_KINDS)[number];
```

**Why:** the type checker then rejects impossible combinations, such as a Cut with a level.

**Enforcement:** review only. Exhaustiveness is enforced by the next rule. (Convention ids: universal.types.illegal-states-unrepresentable, typescript.types.discriminated-unions, adapted: no `status` exception.)

### New variants break compilation everywhere they aren't handled

- Every branch on a union the project owns uses ts-pattern's `match(value).with(...).exhaustive()`. In JSX, the default is an inline `match(...).exhaustive()`.
- **No `switch`.** Plain `if` is for booleans, nullish checks and early returns that narrow one case.
- `.otherwise()` is banned on unions the project owns. It is allowed only on open or external input: `unknown`, strings from outside, third-party error shapes.
- A lookup table keyed by variant is a total `Record<Kind, …>` (written with `satisfies`, never `Partial`, no fallback lookup). It is used only to isolate a complex feature, and always with the owner's approval.
- Use object patterns, `P.union`, `P.select` sparingly, `P.*` guards on external data, and `isMatching` as a type guard. Avoid `P.when` with arbitrary predicates (use `if`), patterns nested more than two levels, and `.run()`.

Example: adding a third kind of Edit must fail type checking in every place that handles Cuts and Volume changes, starting with the Edit rules.

**Why:** a `switch` relies on a `never` check that is easy to forget, and `.otherwise()` silently swallows new variants.

**Enforcement:** the type checker for `.exhaustive()`, and the `no-switch` Biome plugin (see [Tooling](tooling.md#biome-plugins)). `.otherwise()` is checked by review. (Convention ids: universal.types.new-variants-break-compilation, typescript.types.exhaustive-matching.)

### Async failures can't be dropped silently

Every promise is awaited, returned or handled explicitly. A promise is never passed where a boolean or a void callback is expected. Import cycles are not allowed either.

**Why:** an async operation nobody waits for loses its error and its ordering, and those bugs are hard to reproduce.

**Enforcement:** Biome's `noFloatingPromises`, `noMisusedPromises` and `noImportCycles`, as errors. The promise rules are in Biome's `nursery` group: if an update breaks them, fix the code or ask the owner, never turn them off. (Convention ids: universal.types.no-silent-async-failures, typescript.types.no-floating-promises.)

## Errors

Foreseeable failures are values, returned with neverthrow. See [ADR 0002](../adr/0002-foreseeable-failures-are-values-with-neverthrow.md).

### Effect modules never throw for foreseeable failures

- The storage module, the YouTube module and the parsing of Project files return a neverthrow `Result` (or `ResultAsync`) for every failure they can foresee: a rejected token, someone else saved first, a network failure, a Project file that doesn't parse.
- Only bugs throw.
- The Edit rules are pure and total: they return plain values. They return a `Result` only where a rule can really fail.
- The UI receives error values from these modules and decides what the user sees (see [Frontend](frontend.md#the-ui-writes-what-the-user-reads)).
- The one place a Result becomes a throw is inside a TanStack Query function, through `orThrow` (see [Frontend](frontend.md#results-reach-tanstack-query-through-one-helper)).

**Why:** a module's whole failure surface is in its return type, so the UI can handle each case exhaustively and nothing escapes as an exception.

**Enforcement:** by type, at each caller. Nothing checks that a `Result` is used. (Convention id: errors.neverthrow.never-throw, adapted: the effect modules and parsing, not a server's use cases.)

### An error value is `{ kind, cause? }`

- An error value is `{ kind: "SCREAMING_SNAKE_CASE", cause?: unknown }`. Error unions are therefore discriminated unions on `kind`, declared inline.
- Detail goes in `cause`: the caught exception, the conflicting value. There is no `message` field.
- Kinds are specific (`TOKEN_REJECTED`, `PROJECT_NOT_FOUND`) or generic (`NETWORK_ERROR`, `UNEXPECTED_ERROR`).

**Why:** `kind` makes errors exhaustively matchable, and with no `message`, text for the user can only be written in the UI.

**Enforcement:** the helpers in the next rule. (Convention id: errors.neverthrow.error-shape.)

### Errors are built with helpers

- Errors are built with the helpers of the `results/` module: `simpleError(kind)` and `errorWithCause(kind, cause)`, plus their `Async` forms for a function that returns a `ResultAsync` without awaiting.
- Only `results/` imports neverthrow's `err` and `errAsync`.
- `results/` also holds the types that merge an inferred union of branches back into one `Result` (see below).

**Why:** a bare `err({ kind: "X" })` widens `kind` to `string`. The helpers keep kinds as literals.

**Enforcement:** the `errors-via-results` Biome plugin (see [Tooling](tooling.md#biome-plugins)). The helpers are [`simple-error.ts`](../../src/results/simple-error.ts) and [`error-with-cause.ts`](../../src/results/error-with-cause.ts), and the merge types are in [`merge-result.ts`](../../src/results/merge-result.ts). (Convention id: errors.neverthrow.build-with-helpers, adapted: a `results/` module, since there is no `utils/` folder.)

### Imperative style: return early on `isErr()`

- Check each `Result` and return early: `if (result.isErr()) return result;`.
- To react to particular kinds from a callee, `match` on `result.error`: exhaustively, or on the kinds you handle while returning the rest.
- No `.andThen` / `.map` chains and no `safeTry` generators.

```ts
const project = await storage.loadProject(projectId);
if (project.isErr()) {
  return project;
}
```

**Why:** it reads like ordinary TypeScript, debugs with ordinary breakpoints, and infers clean unions.

**Enforcement:** review only. (Convention id: errors.neverthrow.imperative-style.)

### Return the inferred union

- A function that returns `ok`/`err` branches keeps the union TypeScript infers. Its return type is not declared.
- Code that consumes such a union merges it with the `MergeResult` type from `results/`.

**Why:** declaring error unions by hand duplicates what the compiler knows, and the copy drifts.

**Enforcement:** review only. (Convention id: errors.neverthrow.inferred-unions.)

### Wrap throwing calls only at the edges

`Result.fromThrowable` and `ResultAsync.fromPromise` are used only where third-party code can throw: calls to GitHub's API, local storage, YouTube's oEmbed endpoint, the YouTube player API and `JSON.parse` of external data. Everything else receives `Result`s and wraps nothing itself.

**Why:** each throwing boundary is wrapped once, so the rest of the code needs no `try`/`catch`.

**Enforcement:** review only. (Convention id: errors.neverthrow.wrap-at-edges.)

## Sharing code

### Extracting shared code is the owner's call, and a little duplication is fine

- Every extraction of shared code is the owner's call (see [What the owner decides](../../ARCHITECTURE.md#what-the-owner-decides)). The agent proposes it and never extracts alone.
- A little duplication is better than shared code that has no clear owner.
- Shared code stays in the domain or module that owns it. There is no `shared/`, `common/` or `utils/` folder.
- This covers hooks, components, helpers for the Edit rules, test fakes and URL-state parsers.
- Shared code gets its own tests (see [Testing](testing.md#shared-code-gets-its-own-tests)).

**Why:** sharing too early couples features that later diverge, and a grab-bag folder has no owner.

**Enforcement:** review. (Convention id: universal.sharing.owner-approved-extraction, adapted: examples taken from a client-only app.)

### Module boundaries are enforced by a tool

- [Dependency directions](../../ARCHITECTURE.md#dependency-directions) lists which module may import which. Nothing imports the app's entry point.
- Each direction is a Biome import restriction on a folder or a file role, not a review comment. How these restrictions are written is in [Tooling](tooling.md#how-import-restrictions-are-written).
- A lint message says where the code should go instead.

The rules are listed in [Tooling](tooling.md#import-restrictions) and live in the `overrides` of [`biome.json`](../../biome.json).

**Why:** boundaries that rely on review erode, and lint messages tell an agent where code belongs.

**Enforcement:** `pnpm lint`. (Convention id: universal.sharing.enforce-boundaries, principle now, rules deferred.)

## External effects

### Each kind of external effect goes through one module

The app has three external effects, and each one has exactly one module allowed to perform it:

| Effect | Owning module |
|---|---|
| GitHub's REST API (the data repo) | the storage module |
| Local storage (the device's token and data repo) | the storage module |
| YouTube: video lookups through oEmbed, and the embedded player | the YouTube module |

- Everything else calls the owning module.
- The module speaks the domain. Callers pass a Project id, never a URL, a file path or a storage key. They get back domain values, or error values as described in [Errors](#errors).
- Each module has a **contract**, a real implementation and a fake one: `storage/storage.ts` (the type and its error kinds), `storage/github-storage.ts` and `storage/storage.fake.ts`; `youtube/youtube.ts`, `youtube/youtube-player.ts` and `youtube/youtube.fake.ts`. Tests use the fake (see [Testing](testing.md)).
- Only `main.tsx` and `app-root.tsx` import a real implementation. `main.tsx` builds each module, and the app root provides it through the contexts of `services.tsx`. The UI reaches it with `useStorage()` or `useYouTube()`, and no code builds one at the call site.

**Why:** retries, error conversion and the data repo's layout then live in one tested place, and tests swap one module.

**Enforcement:** the `effects-in-their-modules` Biome plugin bans `fetch`, importing `ky`, `localStorage`, `sessionStorage` and the YouTube player API global `YT` outside `src/storage/` and `src/youtube/` (see [Tooling](tooling.md#biome-plugins)). The `real-effects-at-the-root` plugin keeps the real implementations out of everything but `main.tsx` and `app-root.tsx`. (Convention id: universal.backend.one-module-per-effect, adapted to the browser's effects.)

### Stored Project files are parsed, never trusted

- The storage module reads a Project file as `unknown`. The code that owns the Project shape parses it into the domain types on read and validates it on write.
- A file that doesn't parse is an error value, shown to the user once. It never crashes the app.
- One module, the Project file module, owns the format and every version of it. An older file is upgraded when read and written back only at its next save (see [Storage](storage.md#older-files-are-upgraded-when-read)).

**Why:** the data repo can be edited by hand or by an older version of the app, so a raw file is never trusted by accident.

**Enforcement:** by type: the raw value is `unknown` until parsed. (Convention id: universal.db.parse-stored-documents, adapted: Project files in the data repo rather than database columns.)

## Configuration

### Configuration is parsed once, in one module

- The app reads its build-time configuration once, in one module, parsed with a schema. Invalid configuration fails visibly at startup.
- Every other module receives configuration values from the app's root. None reads the environment itself.
- A fresh clone runs the dev command with no setup.
- The dev setup never points at the real Library by default.
- The data repo's owner and name are not configuration: each device enters them at runtime, with the token (see [Storage](storage.md#each-device-connects-once-at-runtime)).

**Why:** configuration errors show at startup, modules stay testable without an environment, and development can't damage real Projects.

**Implementation:**

- `src/config.ts` parses `import.meta.env` once with Zod and exports the result. Its variables:

  | Variable | Values | Default |
  |---|---|---|
  | `VITE_STORAGE` | `github` or `fake` | `github` |
  | `VITE_LOG_LEVEL` | a LogTape level | `info` |

- Vite loads the env files itself: no dotenv. `.env.development` is committed and sets `VITE_STORAGE=fake`, so `pnpm dev` runs on the fake storage module, seeded with a few sample Projects. A fresh clone needs no token, and development never touches the real Library. The YouTube module is always the real one: a video lookup changes nothing.
- `.env.local` is gitignored. It is the deliberate way to point the dev server at a real data repo. `.env.example` is committed and documents every variable with its default.
- `main.tsx` loads the fake storage module with a dynamic `import()` only when `VITE_STORAGE` is `fake`, so the production bundle doesn't contain it. The import sits behind a check of `import.meta.env.VITE_STORAGE` itself, the one read outside `config.ts`: Vite inlines it at build time, so without the fake the import is dead code and no chunk is emitted.

**Enforcement:** Zod at startup. The rest is review. (Convention ids: universal.deps.env-parsed-once, adapted: no server, only build-time configuration; tooling.local-run.env-files, adapted: Vite loads the files, and the fake storage module stands in for throwaway data.)

## Logging

### One logger module, and no raw console calls

- Logging uses LogTape. One logger module configures it once, at startup, with a console sink. Nothing is shipped anywhere.
- Categories are hierarchical: `["app", <area>]`, for example `["app", "storage"]` or `["app", "youtube"]`.
- Modules get their logger at module level with `getLogger([...])`.
- Context such as a Project id is attached with `withContext({ … })`, not repeated in each message.
- Log messages are for developers. Text the user reads is written in the UI (see [Frontend](frontend.md#the-ui-writes-what-the-user-reads)).

**Why:** logs can be filtered by area and level, and no stray debug output is left behind.

**Enforcement:** Biome's `noConsole`, as an error. The logger module never calls `console` itself: LogTape's console sink does. (Convention ids: universal.logging.structured-logger, typescript.tooling.logtape, adapted: browser console only.)

## Startup

### The app starts in a fixed order

The entry point does these steps, in this order:

1. Parse the configuration (see [Configuration](#configuration-is-parsed-once-in-one-module)).
2. Configure logging.
3. Read the device's token.
4. Build the storage module and the YouTube module.
5. Build the QueryClient (`createQueryClient()`), then the router (`createRouter(queryClient, storage)`), so loaders reach both.
6. Render the app, passing them to `AppRoot` as props.

There is no shutdown step.

**Why:** each step depends on the ones before it. For example, logging exists before anything can fail. The QueryClient and the router are built outside React because, under `StrictMode`, a `useState` initializer runs twice in dev, and a discarded router stays initialized with a history listener.

**Enforcement:** review only. (Convention id: universal.local-run.boot-and-shutdown, adapted: a single-page app has no shutdown.)

## Dependencies and toolchain

### Version ranges by default, exact pins where stability isn't promised

- Dependencies take caret ranges by default (`^major.minor`).
- These are pinned exactly: prereleases (beta, RC) until they are stable, Biome (its updates change formatting and lint output), and pnpm, in `package.json` `packageManager` and in `mise.toml`.
- The lockfile is committed.
- GitHub Actions are pinned to their major tag (`@vN`), with no Dependabot for now (see [CI and deploy](tooling.md#ci-and-deploy)).
- [Tooling](tooling.md#stack) lists each dependency with its pin and the decision that added it.

**Why:** ranges bring fixes, and exact pins avoid surprise breakage where semver isn't promised or where updates change output.

**Enforcement:** review only. (Convention ids: universal.deps.version-policy, typescript.tooling.npm-version-pinning.)

### mise pins the runtimes and pnpm

- `mise.toml` pins the runtimes at the major version, `node = "26"`, and pnpm at the exact version of `package.json` `packageManager`, `pnpm = "12.29.0"`. The two pnpm pins change together.
- There are no mise tasks and no mise env. Scripts live in `package.json`, and configuration lives in env files.

**Why:** one command installs the right runtimes and package manager, and nothing about the project's commands hides in a second tool.

**Enforcement:** review only. (Convention id: universal.deps.mise-toolchain, adapted: runtimes at the major version, plus pnpm.)
