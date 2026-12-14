# Tooling

Back to the [architecture overview](../../ARCHITECTURE.md) · [glossary](../../GLOSSARY.md)

The stack, the commands, and how the tools are configured. The rules these tools enforce are explained in [Code conventions](code-conventions.md). This doc says where and how each one is wired.

## Stack

The project is one package: TypeScript, managed with pnpm, with no workspaces and no task runner. The scaffold writes the versions into `package.json`. This table says how each one is pinned (see [Code conventions](code-conventions.md#version-ranges-by-default-exact-pins-where-stability-isnt-promised)) and which decision added it.

| Tool | Role | Pin | Added by |
|---|---|---|---|
| Node 26 | runtime for the tools | major, in `mise.toml` | Language, monorepo and toolchain |
| pnpm | package manager | exact, in `packageManager` and `mise.toml` | Language, monorepo and toolchain |
| TypeScript | language and type checker | caret | Language, monorepo and toolchain |
| Biome | linter and formatter | exact | Language, monorepo and toolchain |
| Vitest | test runner | caret | Language, monorepo and toolchain |
| neverthrow | errors as values ([ADR 0002](../adr/0002-foreseeable-failures-are-values-with-neverthrow.md)) | caret | Language, monorepo and toolchain |
| ts-pattern | exhaustive matching | caret | Language, monorepo and toolchain |
| LogTape | logging | caret | Language, monorepo and toolchain |
| Zod | runtime schemas: Project files, configuration | caret | Projects in the data repo |
| ky | HTTP client of the storage module and the YouTube module | caret | Projects in the data repo |
| remark-cli, remark-validate-links | Markdown link check | caret | Language, monorepo and toolchain |
| React 19, react-dom | UI framework | caret | UI stack and folder structure |
| Vite, @vitejs/plugin-react | dev server and build | caret | UI stack and folder structure |
| React Router v8 (`react-router`) | hash routing, data mode ([ADR 0004](../adr/0004-react-router-in-data-mode-with-hash-history.md)) | caret | UI stack and folder structure |
| TanStack Query (`@tanstack/react-query`) | data repo cache | caret | UI stack and folder structure |
| TanStack Form (`@tanstack/react-form`) | forms | caret | UI stack and folder structure |
| Tailwind CSS v4, `@tailwindcss/vite` | styling | caret | UI stack and folder structure |
| Base UI (`@base-ui/react`), class-variance-authority, cn | the UI kit's primitives and class helpers ([ADR 0005](../adr/0005-ui-kit-components-copied-from-shadcn-then-owned.md)) | caret | UI stack and folder structure |
| lucide-react | icons | caret | UI stack and folder structure |
| Sonner | notifications | caret | UI stack and folder structure |
| jsdom, @testing-library/react, @testing-library/user-event | component tests | caret | UI stack and folder structure |
| @types/youtube | types of YouTube's IFrame Player API, for the Embedded player | caret | Player: play the Source video |

What each UI library is for, and the rules around it, are in [Frontend](frontend.md#stack).

**Why one package:** there is one app, one build and one deploy. Folder boundaries are enforced by Biome import restrictions, so separate packages would only add ceremony to every feature. See [Revisit later](../../ARCHITECTURE.md#revisit-later).

## Commands

The five commands of [Done](../../ARCHITECTURE.md#done) are root scripts in `package.json`:

| Command | Runs | What it does |
|---|---|---|
| `pnpm fix` | `biome check --write` | formats, sorts imports, applies safe lint fixes |
| `pnpm lint` | `biome check --error-on-warnings && pnpm lint:docs` | lint and format check (warnings fail), then the Markdown link check |
| `pnpm typecheck` | `tsc --noEmit` | type checks the whole codebase |
| `pnpm test` | `vitest run` | runs every test once, in both Vitest projects |
| `pnpm build` | `vite build` | builds the static app into `dist/`, as GitHub Pages serves it |

`pnpm lint:docs` is the Markdown link check on its own (see [Markdown link check](#markdown-link-check)).

(Convention id: typescript.tooling.done-commands, adapted: one package, so no Turbo.)

The app's own scripts sit beside them: `pnpm dev` (`vite`, on the fake storage module, see [Configuration](code-conventions.md#configuration-is-parsed-once-in-one-module)) and `pnpm preview` (`vite preview`, serves the built `dist/`).

## CI and deploy

One GitHub Actions workflow, [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), checks `main` and publishes the app to GitHub Pages at <https://lucasroig.github.io/yt-sleep-studio/>.

- **Triggers:** a push to `main`, and `workflow_dispatch` to rerun by hand. Pull requests get no run, so the done commands run locally are the only check before `main`.
- **`checks` job:** `pnpm install --frozen-lockfile`, then `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, then it uploads `dist/` as the Pages artifact. CI never runs `pnpm fix` and never writes to the repo.
- **`deploy` job:** needs `checks`, and publishes the artifact with `actions/deploy-pages` into the `github-pages` environment. Only this job gets `pages: write` and `id-token: write`; the workflow has `contents: read`.
- **Toolchain:** `jdx/mise-action` installs Node and pnpm from `mise.toml`, so their versions live in one place. The pnpm store is cached, keyed on `pnpm-lock.yaml`.
- **Production build:** the configuration defaults of [`src/config.ts`](../../src/config.ts) (real GitHub storage, `info` logs), so the workflow sets no env vars. Hash routing needs no `404.html` fallback.
- **Concurrency:** one `pages` group, with `cancel-in-progress: false`, so a deploy in progress is never cut off.
- **Actions are pinned to major tags** (`@vN`), with no Dependabot for now (see [Version ranges](code-conventions.md#version-ranges-by-default-exact-pins-where-stability-isnt-promised)).
- Pages must have **Settings → Pages → Source: GitHub Actions** set in the repo.

## Vite and Vitest

- One `vite.config.ts` configures the build and Vitest. Plugins: `@vitejs/plugin-react` and `@tailwindcss/vite`. `base` is the GitHub Pages path of the app, `/yt-sleep-studio/`.
- Ports are Vite's defaults, fixed with `strictPort: true`: `pnpm dev` on `5173`, `pnpm preview` on `4173`. A busy port fails instead of moving, so the URL is always known. Both serve the app under `base`.
- Vitest has two `projects`: `unit` runs `src/**/*.test.ts` in Node, and `ui` runs `src/**/*.test.tsx` in jsdom, with a setup file that calls Testing Library's `cleanup()` after each test (see [Testing](testing.md#component-tests-run-in-jsdom-with-testing-library)).
- Vitest's globals stay off: tests import `describe`, `it` and `expect` from `vitest`.

## Formatting

- `.editorconfig`: `indent_style = space`, `indent_size = 2`, `end_of_line = lf`, `charset = utf-8`, `insert_final_newline = true`, `max_line_length = 100`.
- `biome.json` reads it (`formatter.useEditorconfig: true`) and adds what EditorConfig can't express: `lineWidth: 100`, `quoteStyle: "double"`, `semicolons: "always"`, `trailingCommas: "all"`.
- Imports are sorted by Biome's default import organizer. Lint enforces the order, and `pnpm fix` applies it.
- Markdown is written by hand: `markdown.formatter.enabled: false`. A formatter pads every table to its widest cell, so a one-cell edit rewrites the whole table and buries the real change in the diff. remark checks the links (see [Markdown link check](#markdown-link-check)).
- VS Code recommends the `biomejs.biome` extension and uses it as the default formatter with `editor.formatOnSave`, without `codeActionsOnSave`. `js/ts.tsdk.path` points it at the project's TypeScript, so the editor reports what `pnpm typecheck` reports.

(Convention id: typescript.naming.formatting.)

## TypeScript

One `tsconfig.json` at the root, type-check only (the bundler and Vitest compile the code):

```json
"strict": true,
"noUncheckedIndexedAccess": true,
"verbatimModuleSyntax": true,
"isolatedModules": true,
"moduleDetection": "force",
"noEmit": true,
"module": "preserve",
"moduleResolution": "bundler",
"skipLibCheck": true,
"types": ["vite/client"]
```

The DOM libraries are added to `lib`. `types` lists the global types explicitly, so none leak in: a global type is added only when the code needs it. `vite/client` is there for `import.meta.env`, which `config.ts` reads, and `youtube` for the `YT` global of YouTube's IFrame Player API, which only `src/youtube/` may use. No `paths`: imports across folders go through the `#src/*` subpath import in `package.json`, which maps to `./src/*.js`. TypeScript, Vite and Vitest all map that `.js` back to the `.ts` or `.tsx` source. A target list like `["./src/*.ts", "./src/*.tsx"]` passes typecheck but fails `pnpm build`, because Vite tries only the first entry.

**Why:** `noUncheckedIndexedAccess` forces handling missing array and record entries, and `verbatimModuleSyntax` keeps type-only imports explicit.

(Convention id: typescript.types.strict-tsconfig, adapted: one config file.)

## Lint rules

### Baseline

- One `biome.json` at the root. Linting uses the `recommended` preset.
- `pnpm lint` runs with `--error-on-warnings`, so a warning fails like an error. Every rule turned on beyond the preset is set to `"error"`, never `"warn"`.
- Biome reads `.gitignore` (`vcs.useIgnoreFile: true`).
- Deliberately off: `noDefaultExport` (tool config files need default exports), `noUnresolvedImports` and `noUndeclaredDependencies` (`tsc` and pnpm already catch both).
- Disabling a rule, in config, in an override or with a `biome-ignore` comment, needs the owner's approval (see [Never disable a lint rule](../../ARCHITECTURE.md#never-disable-a-lint-rule)). A `biome-ignore` comment states its reason after the colon.

**Why:** with warnings failing, there is no "noise" tier an agent learns to ignore, and one config shows every restriction in one place.

(Convention id: lint.biome.strict-baseline.)

### Rules added beyond the preset

| Rule | Convention |
|---|---|
| `style.useFilenamingConvention` (kebab-case) | [One file naming convention](code-conventions.md#one-file-naming-convention-documented-and-enforced) |
| `nursery.noFloatingPromises`, `nursery.noMisusedPromises` | [Async failures can't be dropped silently](code-conventions.md#async-failures-cant-be-dropped-silently) |
| `suspicious.noImportCycles` | [Async failures can't be dropped silently](code-conventions.md#async-failures-cant-be-dropped-silently) |
| `suspicious.noConsole` | [One logger module](code-conventions.md#one-logger-module-and-no-raw-console-calls) |

### How import restrictions are written

Folder boundaries use `noRestrictedImports` in `overrides`. Biome has traps here, so these rules apply:

- **Overrides replace each other.** When several overrides match a file and set the same rule, the later one's options replace the earlier one's: they don't merge. So each combination of file sets gets one override that repeats every pattern applying to it, placed after the broader ones. `!` exclusions in `includes` keep broad overrides from fighting narrow ones. A ban that would have to be repeated across many overrides becomes a plugin instead.
- **Patterns match the raw import string**, as gitignore-style globs read in order: the last match wins, and `!` allows. Use `**`, never `*`, because `*` doesn't cross `/`. Biome never resolves the path, so a pattern names folders by their `#src/` path, which is the same at any depth (see [One way to resolve imports](code-conventions.md#one-way-to-resolve-imports-src-across-folders--inside-one)). `#src/` isn't in `:PACKAGE:`.
- **A leaf module gets an allow-list:** `["**", "!:PACKAGE:", "!./**", "!#src/<itself>/**"]` bans everything, then allows the exceptions. A layer gets a deny-list of what it must not reach.
- Use Biome's predefined groups `:NODE:` and `:PACKAGE:` rather than listing package names. To allow only some named exports of a package, use `paths` with `allowImportNames`.
- Every pattern has a `message` that says where the code should go instead. It is the only documentation an agent sees at the moment it breaks a boundary.

```json
{
  "includes": ["src/ui-kit/**"],
  "linter": { "rules": { "style": { "noRestrictedImports": { "level": "error", "options": { "patterns": [
    { "group": ["**", "!:PACKAGE:", "!./**", "!#src/ui-kit/**"],
      "message": "The UI kit imports only npm packages and its own files: pass domain data in through props." }
  ] } } } } }
}
```

(This is the real rule for `src/ui-kit/`, minus its TanStack Query ban. All of them are listed in [Import restrictions](#import-restrictions).)

(Convention ids: lint.biome.override-replacement, lint.biome.allow-list-patterns.)

### Biome plugins

A convention Biome has no rule for, or a repo-wide ban with a path exception, is a GritQL plugin in `biome-plugins/<what-it-bans>.grit`, listed in the root `plugins` array. A plugin doesn't take part in override replacement. Its path exception is a `$filename` regex inside the plugin. Each plugin reports one diagnostic with `severity="error"` and a message naming the replacement, and it is listed here.

| Plugin | Bans | Convention |
|---|---|---|
| [`no-switch.grit`](../../biome-plugins/no-switch.grit) | every `switch` statement | [New variants break compilation](code-conventions.md#new-variants-break-compilation-everywhere-they-arent-handled) |
| [`errors-via-results.grit`](../../biome-plugins/errors-via-results.grit) | importing `err` / `errAsync` from `neverthrow` outside `results/` | [Errors are built with helpers](code-conventions.md#errors-are-built-with-helpers) |
| [`ui-free-layers.grit`](../../biome-plugins/ui-free-layers.grit) | importing or re-exporting `react`, `react-dom` or their subpaths in `src/edits/`, `src/projects/`, `src/storage/` and `src/youtube/`, and `@tanstack/**` in the first three. It would otherwise repeat in four overrides | [Module boundaries are enforced by a tool](code-conventions.md#module-boundaries-are-enforced-by-a-tool) |
| [`cross-folder-imports-via-src.grit`](../../biome-plugins/cross-folder-imports-via-src.grit) | a relative import starting with `../`, and one into a folder (`./<folder>/`) from a file in `src/`'s root | [One way to resolve imports](code-conventions.md#one-way-to-resolve-imports-src-across-folders--inside-one) |
| [`effects-in-their-modules.grit`](../../biome-plugins/effects-in-their-modules.grit) | `fetch`, importing `ky`, `localStorage`, `sessionStorage` and `YT` outside `src/storage/` and `src/youtube/`, as bare globals or through `window.`, `globalThis.` or `self.`. An object key or property of the same name elsewhere is allowed | [Each kind of external effect goes through one module](code-conventions.md#each-kind-of-external-effect-goes-through-one-module) |
| [`real-effects-at-the-root.grit`](../../biome-plugins/real-effects-at-the-root.grit) | importing or re-exporting `github-storage` or `youtube-api` outside `src/main.tsx`, `src/app-root.tsx` and the module's own folder | [Each kind of external effect goes through one module](code-conventions.md#each-kind-of-external-effect-goes-through-one-module) |
| [`no-test-code-in-app.grit`](../../biome-plugins/no-test-code-in-app.grit) | a static import or re-export of a `.fake` or `.test-support` file outside `*.test.*`, `*.fake.*` and `*.test-support.*` files. `main.tsx`'s dynamic `import()` of the fake storage module isn't a static import, so it needs no exception | [A file's role is visible in its name](code-conventions.md#a-files-role-is-visible-in-its-name) |

`errors-via-results` matches each import specifier on its own, so `import { err, errAsync }` reports both, and an alias such as `errAsync as later` is caught too. `effects-in-their-modules` matches only references to the globals, so an object key or a property named `fetch` elsewhere is allowed.

GritQL traps:

- **A regex group is a variable.** `r".*/src/(storage|youtube)/.*"` fails with "regex pattern matched 1 variables, but expected 0". Write the alternatives as `or { r".*/src/storage/.*", r".*/src/youtube/.*" }`.
- **A snippet like `` `err` `` is parsed as an expression,** so it doesn't match an import specifier. Match specifiers by node type and test their text with a regex.
- **Biome shows 20 diagnostics by default.** When checking a plugin by hand, run `biome lint --max-diagnostics=200` so none are hidden.

Each plugin was checked by hand against a deliberate violation.

(Convention id: lint.biome.gritql-plugins.)

## Markdown link check

`pnpm lint:docs` runs `remark-validate-links` over every Markdown file not ignored by `.gitignore`. It fails on a relative link to a missing file or heading.

```json
"lint:docs": "remark . --quiet --frail --no-stdout --use remark-validate-links --ignore-path .gitignore"
```

(Convention id: typescript.tooling.remark-link-check.)

## Import restrictions

The folder rules of [Dependency directions](../../ARCHITECTURE.md#dependency-directions), as `noRestrictedImports` overrides written by the rules of [How import restrictions are written](#how-import-restrictions-are-written). Each override covers one file set, so none of them overlap. Each pattern's `message` says where the code should go instead.

| `includes` | `patterns` (in order: last match wins) | `paths` |
|---|---|---|
| `src/results/**` | `**`, `!:PACKAGE:`, `!./**`, `!#src/results/**` | |
| `src/edits/**` | `**`, `!:PACKAGE:`, `!./**`, `!#src/edits/**`, `!#src/results/**` | |
| `src/projects/**` | as `edits/`, plus `!#src/projects/**` | |
| `src/storage/**` | `**`, `!:PACKAGE:`, `!./**`, `!#src/storage/**`, `!#src/projects/**`, `!#src/edits/**`, `!#src/results/**`, `!#src/logger` | |
| `src/youtube/**` | `**`, `!:PACKAGE:`, `!./**`, `!#src/youtube/**`, `!#src/results/**`, `!#src/logger` | |
| `src/ui-kit/**` | `**`, `!:PACKAGE:`, `!./**`, `!#src/ui-kit/**`, then banned again: `@tanstack/react-query` | |
| `src/library/**`, `src/studio/**`, `src/player/**`, `src/shell/**` | `**/*.page`, `**/routes/**`, `#src/router`, `#src/app-root`, `#src/main`, `react-router/**` | `react-router`: `allowImportNames` `Link`, `NavLink`, `useNavigate` |

Example messages:

- `edits/` importing React: "The Edit rules are pure: no React or TanStack. Put UI code in the mode folder that uses it (library/, studio/, player/ or shell/)."
- A mode importing a `.page` file: "Only route files import a page. Move the shared piece out of the page into its own file."
- A mode importing `useParams`: "Only route files read the URL or use the router's route-level APIs. Take the value as a prop from the page; to navigate, use Link, NavLink or useNavigate."

The bans that cross folders, or would repeat across overrides, are plugins instead (see [Biome plugins](#biome-plugins)): the real effect implementations, test code in app code, and React and TanStack below the UI.

(Convention ids: frontend.react.thin-route-modules, frontend.design-system.domain-free, adapted to this project's folders.)
