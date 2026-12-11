# Tooling

Back to the [architecture overview](../../ARCHITECTURE.md) · [glossary](../../GLOSSARY.md)

The stack, the commands, and how the tools are configured. The rules these tools enforce are explained in [Code conventions](code-conventions.md). This doc says where and how each one is wired.

## Stack

The project is one package: TypeScript, managed with pnpm, with no workspaces and no task runner. The scaffold writes the versions into `package.json`. This table says how each one is pinned (see [Code conventions](code-conventions.md#version-ranges-by-default-exact-pins-where-stability-isnt-promised)) and which decision added it.

| Tool                                                       | Role                                                                                                                   | Pin                                        | Added by                         |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | -------------------------------- |
| Node 26                                                    | runtime for the tools                                                                                                  | major, in `mise.toml`                      | Language, monorepo and toolchain |
| pnpm                                                       | package manager                                                                                                        | exact, in `packageManager` and `mise.toml` | Language, monorepo and toolchain |
| TypeScript                                                 | language and type checker                                                                                              | caret                                      | Language, monorepo and toolchain |
| Biome                                                      | linter and formatter                                                                                                   | exact                                      | Language, monorepo and toolchain |
| Vitest                                                     | test runner                                                                                                            | caret                                      | Language, monorepo and toolchain |
| neverthrow                                                 | errors as values ([ADR 0002](../adr/0002-foreseeable-failures-are-values-with-neverthrow.md))                          | caret                                      | Language, monorepo and toolchain |
| ts-pattern                                                 | exhaustive matching                                                                                                    | caret                                      | Language, monorepo and toolchain |
| LogTape                                                    | logging                                                                                                                | caret                                      | Language, monorepo and toolchain |
| Zod                                                        | runtime schemas: Project files, configuration                                                                          | caret                                      | Projects in the data repo        |
| ky                                                         | HTTP client of the storage module                                                                                      | caret                                      | Projects in the data repo        |
| remark-cli, remark-validate-links                          | Markdown link check                                                                                                    | caret                                      | Language, monorepo and toolchain |
| React 19, react-dom                                        | UI framework                                                                                                           | caret                                      | UI stack and folder structure    |
| Vite, @vitejs/plugin-react                                 | dev server and build                                                                                                   | caret                                      | UI stack and folder structure    |
| React Router v8 (`react-router`)                           | hash routing, data mode ([ADR 0004](../adr/0004-react-router-in-data-mode-with-hash-history.md))                       | caret                                      | UI stack and folder structure    |
| TanStack Query (`@tanstack/react-query`)                   | data repo cache                                                                                                        | caret                                      | UI stack and folder structure    |
| TanStack Form (`@tanstack/react-form`)                     | forms                                                                                                                  | caret                                      | UI stack and folder structure    |
| Tailwind CSS v4, `@tailwindcss/vite`                       | styling                                                                                                                | caret                                      | UI stack and folder structure    |
| Base UI (`@base-ui/react`), class-variance-authority, cn   | the UI kit's primitives and class helpers ([ADR 0005](../adr/0005-ui-kit-components-copied-from-shadcn-then-owned.md)) | caret                                      | UI stack and folder structure    |
| lucide-react                                               | icons                                                                                                                  | caret                                      | UI stack and folder structure    |
| Sonner                                                     | notifications                                                                                                          | caret                                      | UI stack and folder structure    |
| jsdom, @testing-library/react, @testing-library/user-event | component tests                                                                                                        | caret                                      | UI stack and folder structure    |

What each UI library is for, and the rules around it, are in [Frontend](frontend.md#stack).

**Why one package:** there is one app, one build and one deploy. Folder boundaries are enforced by Biome import restrictions, so separate packages would only add ceremony to every feature. See [Revisit later](../../ARCHITECTURE.md#revisit-later).

## Commands

The four commands of [Done](../../ARCHITECTURE.md#done) are root scripts in `package.json`:

| Command          | Runs                                                | What it does                                                        |
| ---------------- | --------------------------------------------------- | ------------------------------------------------------------------- |
| `pnpm fix`       | `biome check --write`                               | formats, sorts imports, applies safe lint fixes                     |
| `pnpm lint`      | `biome check --error-on-warnings && pnpm lint:docs` | lint and format check (warnings fail), then the Markdown link check |
| `pnpm typecheck` | `tsc --noEmit`                                      | type checks the whole codebase                                      |
| `pnpm test`      | `vitest run`                                        | runs every test once, in both Vitest projects                       |

`pnpm lint:docs` is the Markdown link check on its own (see [Markdown link check](#markdown-link-check)).

(Convention id: typescript.tooling.done-commands, adapted: one package, so no Turbo.)

The app's own scripts sit beside them: `pnpm dev` (`vite`, on the fake storage module, see [Configuration](code-conventions.md#configuration-is-parsed-once-in-one-module)), `pnpm build` (`vite build`, static files only) and `pnpm preview` (`vite preview`).

## Vite and Vitest

- One `vite.config.ts` configures the build and Vitest. Plugins: `@vitejs/plugin-react` and `@tailwindcss/vite`. `base` is the GitHub Pages path of the app, `/yt-sleep-studio/`.
- Ports are Vite's defaults, fixed with `strictPort: true`: `pnpm dev` on `5173`, `pnpm preview` on `4173`. A busy port fails instead of moving, so the URL is always known. Both serve the app under `base`.
- Vitest has two `projects`: `unit` runs `src/**/*.test.ts` in Node, and `ui` runs `src/**/*.test.tsx` in jsdom, with a setup file that calls Testing Library's `cleanup()` after each test (see [Testing](testing.md#component-tests-run-in-jsdom-with-testing-library)).
- Vitest's globals stay off: tests import `describe`, `it` and `expect` from `vitest`.

## Formatting

- `.editorconfig`: `indent_style = space`, `indent_size = 2`, `end_of_line = lf`, `charset = utf-8`, `insert_final_newline = true`, `max_line_length = 100`.
- `biome.json` reads it (`formatter.useEditorconfig: true`) and adds what EditorConfig can't express: `lineWidth: 100`, `quoteStyle: "double"`, `semicolons: "always"`, `trailingCommas: "all"`.
- Imports are sorted by Biome's default import organizer. Lint enforces the order, and `pnpm fix` applies it.
- VS Code recommends the `biomejs.biome` extension and uses it as the default formatter with `editor.formatOnSave`, without `codeActionsOnSave`.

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

The DOM libraries are added to `lib`. `types` lists the global types explicitly, so none leak in: a global type is added only when the code needs it. `vite/client` is there for `import.meta.env`, which `config.ts` reads. No `paths`.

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

| Rule                                                      | Convention                                                                                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `style.useFilenamingConvention` (kebab-case)              | [One file naming convention](code-conventions.md#one-file-naming-convention-documented-and-enforced)    |
| `nursery.noFloatingPromises`, `nursery.noMisusedPromises` | [Async failures can't be dropped silently](code-conventions.md#async-failures-cant-be-dropped-silently) |
| `suspicious.noImportCycles`                               | [Async failures can't be dropped silently](code-conventions.md#async-failures-cant-be-dropped-silently) |
| `suspicious.noConsole`                                    | [One logger module](code-conventions.md#one-logger-module-and-no-raw-console-calls)                     |

### How import restrictions are written

Folder boundaries use `noRestrictedImports` in `overrides`. Biome has traps here, so these rules apply:

- **Overrides replace each other.** When several overrides match a file and set the same rule, the later one's options replace the earlier one's: they don't merge. So each combination of file sets gets one override that repeats every pattern applying to it, placed after the broader ones. `!` exclusions in `includes` keep broad overrides from fighting narrow ones. A ban that would have to be repeated across many overrides becomes a plugin instead.
- **Patterns match the raw import string**, as gitignore-style globs read in order: the last match wins, and `!` allows. Use `**`, never `*`, because `*` doesn't cross `/`.
- **A leaf module gets an allow-list:** `["**", "!:PACKAGE:", "!./**"]` bans everything, then allows the exceptions. A layer gets a deny-list of what it must not reach.
- Use Biome's predefined groups `:NODE:` and `:PACKAGE:` rather than listing package names. To allow only some named exports of a package, use `paths` with `allowImportNames`.
- Every pattern has a `message` that says where the code should go instead. It is the only documentation an agent sees at the moment it breaks a boundary.

```json
{
  "includes": ["src/ui-kit/**"],
  "linter": {
    "rules": {
      "style": {
        "noRestrictedImports": {
          "level": "error",
          "options": {
            "patterns": [
              {
                "group": ["**", "!:PACKAGE:", "!./**"],
                "message": "The UI kit imports only npm packages and its own files: pass domain data in through props."
              }
            ]
          }
        }
      }
    }
  }
}
```

(This is the real rule for `src/ui-kit/`, minus its TanStack Query ban. All of them are listed in [Import restrictions](#import-restrictions).)

(Convention ids: lint.biome.override-replacement, lint.biome.allow-list-patterns.)

### Biome plugins

A convention Biome has no rule for, or a repo-wide ban with a path exception, is a GritQL plugin in `biome-plugins/<what-it-bans>.grit`, listed in the root `plugins` array. A plugin doesn't take part in override replacement. Its path exception is a `$filename` regex inside the plugin. Each plugin reports one diagnostic with `severity="error"` and a message naming the replacement, and it is listed here.

| Plugin                          | Bans                                                                                                                                                                                                                         | Convention                                                                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `no-switch.grit`                | every `switch` statement                                                                                                                                                                                                     | [New variants break compilation](code-conventions.md#new-variants-break-compilation-everywhere-they-arent-handled)               |
| `errors-via-results.grit`       | importing `err` / `errAsync` from `neverthrow` outside `results/`                                                                                                                                                            | [Errors are built with helpers](code-conventions.md#errors-are-built-with-helpers)                                               |
| `effects-in-their-modules.grit` | `fetch`, importing `ky`, `localStorage`, `sessionStorage` and `YT` outside `src/storage/` and `src/youtube/` (`$filename` matches `/src/(storage\|youtube)/`)                                                                | [Each kind of external effect goes through one module](code-conventions.md#each-kind-of-external-effect-goes-through-one-module) |
| `real-effects-at-the-root.grit` | importing `github-storage` or `youtube-player` outside `src/main.tsx`, `src/app-root.tsx` and the module's own folder                                                                                                        | [Each kind of external effect goes through one module](code-conventions.md#each-kind-of-external-effect-goes-through-one-module) |
| `no-test-code-in-app.grit`      | a static import of a `.fake` or `.test-support` file outside `*.test.*`, `*.fake.*` and `*.test-support.*` files. `main.tsx`'s dynamic `import()` of the fake storage module isn't a static import, so it needs no exception | [A file's role is visible in its name](code-conventions.md#a-files-role-is-visible-in-its-name)                                  |

The `no-switch` plugin, for example:

```grit
language js

JsSwitchStatement() as $switch where {
  register_diagnostic(span=$switch, message="Don't use `switch`: use ts-pattern `match().exhaustive()`.", severity="error")
}
```

The `errors-via-results` plugin:

```grit
language js

`import { $names } from "neverthrow"` where {
  $filename <: not r".*/results/.*",
  $names <: contains or {
    `err`,
    `errAsync`
  } as $name,
  register_diagnostic(span=$name, message="Build errors with the results/ helpers (simpleError, errorWithCause and their Async forms): only results/ imports err / errAsync.", severity="error")
}
```

**Intent:** the scaffold writes the five plugins.

(Convention id: lint.biome.gritql-plugins.)

## Markdown link check

`pnpm lint:docs` runs `remark-validate-links` over every Markdown file not ignored by `.gitignore`. It fails on a relative link to a missing file or heading.

```json
"lint:docs": "remark . --quiet --frail --no-stdout --use remark-validate-links --ignore-path .gitignore"
```

(Convention id: typescript.tooling.remark-link-check.)

## Import restrictions

The folder rules of [Dependency directions](../../ARCHITECTURE.md#dependency-directions), as `noRestrictedImports` overrides written by the rules of [How import restrictions are written](#how-import-restrictions-are-written). Each override covers one file set, so none of them overlap. Each pattern's `message` says where the code should go instead.

| `includes`                                                         | `patterns` (in order: last match wins)                                                                                                                                              | `paths`                                                             |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `src/results/**`                                                   | `**`, `!:PACKAGE:`, `!./**`                                                                                                                                                         |                                                                     |
| `src/edits/**`                                                     | `**`, `!:PACKAGE:`, `!./**`, `!../results/**`, then banned again: `react`, `react/**`, `react-dom`, `react-dom/**`, `@tanstack/**`                                                  |                                                                     |
| `src/projects/**`                                                  | as `edits/`, plus `!../edits/**` before the bans                                                                                                                                    |                                                                     |
| `src/storage/**`                                                   | `**`, `!:PACKAGE:`, `!./**`, `!../projects/**`, `!../edits/**`, `!../results/**`, `!../logger`, then banned again: `react`, `react/**`, `react-dom`, `react-dom/**`, `@tanstack/**` |                                                                     |
| `src/youtube/**`                                                   | `**`, `!:PACKAGE:`, `!./**`, `!../results/**`, `!../logger`, then banned again: `react`, `react/**`, `react-dom`, `react-dom/**`                                                    |                                                                     |
| `src/ui-kit/**`                                                    | `**`, `!:PACKAGE:`, `!./**`, then banned again: `@tanstack/react-query`                                                                                                             |                                                                     |
| `src/library/**`, `src/studio/**`, `src/player/**`, `src/shell/**` | `**/*.page`, `**/routes/**`, `../router`, `../app-root`, `../main`                                                                                                                  | `react-router`: `allowImportNames` `Link`, `NavLink`, `useNavigate` |

Example messages:

- `edits/` importing React: "The Edit rules are pure: no React or TanStack. Put UI code in the mode folder that uses it."
- A mode importing a `.page` file: "Only route files import a page. Move the shared piece out of the page into its own file."
- A mode importing `useParams`: "Only route files read the URL. Take the value as a prop from the page."

The two bans that cross folders are plugins instead (see [Biome plugins](#biome-plugins)): the real effect implementations, and test code in app code.

(Convention ids: frontend.react.thin-route-modules, frontend.design-system.domain-free, adapted to this project's folders.)
