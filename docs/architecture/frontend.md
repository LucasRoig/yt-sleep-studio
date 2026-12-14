# Frontend

Back to the [architecture overview](../../ARCHITECTURE.md) · [glossary](../../GLOSSARY.md)

How the app's UI is structured: routes, screens, state, the data repo cache, errors, forms and the UI kit. The whole app runs in the browser ([ADR 0001](../adr/0001-static-site-with-projects-in-a-private-github-repo.md)). Where each folder sits, and which may import which, is in [Folder structure](../../ARCHITECTURE.md#folder-structure) and [Dependency directions](../../ARCHITECTURE.md#dependency-directions).

## Stack

| Library | Role |
|---|---|
| React 19 | UI framework, without the React Compiler |
| Vite | dev server and build, also the base of Vitest's config |
| React Router v8, data mode | hash routing ([ADR 0004](../adr/0004-react-router-in-data-mode-with-hash-history.md)) |
| TanStack Query | cache of what is read from the data repo |
| TanStack Form | forms, validated with Zod schemas |
| Tailwind CSS v4 | styling, through its Vite plugin |
| shadcn (Base UI) | source of the UI kit's components ([ADR 0005](../adr/0005-ui-kit-components-copied-from-shadcn-then-owned.md)) |
| Sonner | notifications (shadcn's toast) |
| lucide-react | icons |

No URL-state library: see [Revisit later](../../ARCHITECTURE.md#revisit-later). How each one is pinned is in [Tooling](tooling.md#stack).

## Routes are thin, and screens don't know the router

- A route file only binds a URL to a screen. It parses the URL's params, starts loading data, and renders one screen component with the params as plain props.
- Everything else (screens, components, domain UI) gets what it needs as props or from the data layer. It uses at most the router's navigation primitives: links, navigate, and the URL builders.
- One screen per route and one route per screen. Only route files import screens.

**Implementation:**

- The route table is `src/router.tsx`, written by hand with `createHashRouter` (see [ADR 0004](../adr/0004-react-router-in-data-mode-with-hash-history.md)). `createRouter(queryClient, storage)` passes both to each route's loader builder, such as `playProjectLoader(queryClient, storage)`.
- A route file is `src/routes/<verb>-<noun>.tsx`. It exports the route's `loader` and its element. Only route files use the router's route-level APIs: `useParams`, `Outlet`, `errorElement`, `loader`.
- A screen's top component is a **page**: `<mode>/<verb>-<noun>.page.tsx`, exporting `<Verb><Noun>Page` (see [Code conventions](code-conventions.md#a-files-role-is-visible-in-its-name)).
- `library/`, `studio/`, `player/` and `shell/` import only `Link`, `NavLink` and `useNavigate` from `react-router`, and never a route file or a `.page` file.
- URLs are built by the functions of `src/urls.ts`, such as `playUrl(projectId)`. A component never writes a URL as a string literal. Data mode has no typed `href`, so these functions stand in for it.

Example: [`routes/play-project.tsx`](../../src/routes/play-project.tsx), the route for `#/play/<project-id>`, reads `projectId`, warms the Project's query in its loader, and renders `<PlayProjectPage projectId={projectId} />`. The Player screen never reads the URL itself.

**Why:** a screen that receives plain props can be tested and reused without a router, and a later router change stays confined to route files and links.

**Enforcement:** `pnpm lint`: a Biome import restriction on the mode folders and `shell/` (see [Tooling](tooling.md#import-restrictions)). The rest is review. (Convention ids: universal.frontend.thin-routes, frontend.react.thin-route-modules, adapted: data mode, so `urls.ts` replaces the generated `href`.)

## Loaders warm the cache, and pages read it

- A loader returns nothing. It `await`s `queryClient.query(...)` for every query the screen needs on its first render (`Promise.all` when there are several). Navigation then waits for the data, and a failed load lands in the route's error element.
- `query` keeps the client's default `staleTime` (infinite), so it reuses cached data until a write invalidates it, then fetches. It replaces the deprecated `ensureQueryData` and `fetchQuery`. Don't pass `staleTime: "static"`: that would ignore the invalidation.
- The page reads the same query with `useSuspenseQuery(...)`. No code uses `useLoaderData`.
- Query options are built once per read in `src/queries.ts`, for example `libraryQuery(storage)` and `projectQuery(storage, projectId)`. A loader and a page share the builder, so they can't disagree on the key.
- A query read only after a later interaction isn't warmed. It loads where it is read.
- Mutations are written inline at their call site with `useMutation`.

**Why:** the page renders with its data already there, and every first-load failure goes through one path, the error element.

**Enforcement:** review only. (Convention id: frontend.react-router-spa.loaders-warm-query, adapted: the options are shared in `queries.ts` because a loader and a page need the storage module and must agree on the key.)

## Each kind of UI state has one owner, and there is no global store

- Projects read from the data repo live in a remote-data cache. They are never copied into client state.
- State that should survive a reload or be bookmarkable lives in the URL, such as which Project the Player shows.
- Edits in progress live in form state or local component state.
- There is no app-wide client store. State shared by a few screens sits in their nearest common component.

**Implementation:**

- The cache is TanStack Query. Its data is never copied into `useState`.
- URL state is path params only, read by route files. There is no query-string state yet (see [Revisit later](../../ARCHITECTURE.md#revisit-later)).
- Edits in progress live in TanStack Form or `useState`.
- No store library. State shared by a few screens goes in a React context scoped to the layout route that wraps them.

**Why:** a store would duplicate the cache and the URL, and the copies would drift. The data repo is the only source of truth for Projects.

**Enforcement:** review only. (Convention ids: universal.frontend.state-owners, adapted; frontend.react.state-owners, adapted: no nuqs, so URL state is path params only.)

## After a write, refetch rather than patch the cache

- Cached data from the data repo never goes stale by time. It is refreshed after writes.
- One central hook marks every cached read stale after every successful write. No write declares which reads it affects.
- No optimistic updates: the control waits for the write, then the refetch shows the result.
- Reads bypass the browser's HTTP cache. GitHub's API responses may be cached for up to about 60 seconds, and without the bypass the refetch could show data from before the write.

**Implementation:**

- One `QueryClient`, built by `createQueryClient()` in `app-root.tsx` and called once by `main.tsx`, with `staleTime: Infinity`, `retry: false`, `refetchOnWindowFocus: false`, and no mutation retries.
- Its `MutationCache` `onSuccess` calls `queryClient.invalidateQueries()` with no key.
- A control is disabled while its mutation is pending.
- Bypassing the HTTP cache is the storage module's job (see [Storage](storage.md#calling-githubs-api)).

```ts
const queryClient: QueryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: Number.POSITIVE_INFINITY, retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
  mutationCache: new MutationCache({
    onSuccess: () => queryClient.invalidateQueries(),
  }),
});
```

**Why:** a per-write list of affected reads is a rule every new write can silently get wrong. With one user and a handful of Projects, refetching everything is cheap.

**Enforcement:** review only. (Convention ids: universal.frontend.coarse-cache-invalidation, adapted for a remote API; frontend.query-forms.global-invalidation.)

## Results reach TanStack Query through one helper

- TanStack Query sees a failure only when its function throws. So a query or mutation function unwraps the storage module's `Result` with `orThrow(result)`, from `results/`.
- `orThrow` throws a `ResultError`, an `Error` subclass carrying the error value `{ kind, cause? }`.
- The global handlers and the error elements read the code from `ResultError`'s `kind`.
- `orThrow` is used only inside query and mutation functions. Everywhere else, Results are checked with `isErr()` and never thrown (see [Code conventions](code-conventions.md#errors)).

```ts
export const projectQuery = (storage: Storage, projectId: string) =>
  queryOptions({
    queryKey: ["projects", projectId],
    queryFn: async () => orThrow(await storage.loadProject(projectId)),
  });
```

**Why:** the error boundaries and the global notification need a thrown error, while the rest of the code keeps failures as values ([ADR 0002](../adr/0002-foreseeable-failures-are-values-with-neverthrow.md)). One helper keeps the crossing in one place.

**Enforcement:** review only. `orThrow` and `ResultError` are in [`or-throw.ts`](../../src/results/or-throw.ts).

## Every failure is shown to the user once

- The storage module turns every GitHub API failure into an error **code**, for example: token missing or rejected, token can't write, someone else saved first, rate-limited, offline. The full list is in [Storage](storage.md#calling-githubs-api).
- A central handler shows a generic notification with the code for any failure nothing else handles.
- A rejected token is handled once, globally: the app asks for a new token instead of notifying.
- A screen that shows an error in place (a form, a field) opts out of the fallback for that call, declaratively.
- A failed first load goes to the screen's error boundary. Only a failed background refresh notifies.

**Implementation:**

- The `MutationCache` `onError` shows one notification, with the `kind` of the `ResultError`, unless the mutation's `meta.errorDisplay === "form"`.
- `meta` is typed through TanStack Query's `Register` interface, so `errorDisplay` is a checked literal.
- The `QueryCache` `onError` notifies only when a query that already has data fails to refresh. A failed first load throws to the error element.
- A rejected token opens the "connect this device" prompt in `shell/` instead of notifying. On a screen's first load, the shell's error element shows it for a `TOKEN_REJECTED` error, and so does the shell after Disconnect, which also removes every cached read so another data repo never shows them. Once connected, the route navigates to the current URL again: that reruns the loaders and, unlike a revalidation, also clears the error element.
- Notifications use Sonner. The toast id is the `kind`, so repeats don't stack.

```ts
declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: { errorDisplay?: "form" };
  }
}
```

**Why:** no failure is silent and none is shown twice. A call site writes code only for the errors it can explain better than the fallback.

**Enforcement:** partly by type (`errorDisplay` is checked through `Register`), the rest is review. (Convention ids: universal.frontend.errors-shown-once, adapted: the codes come from the storage module, since there is no server; frontend.query-forms.error-display, adapted: no oRPC, the code is the `ResultError`'s `kind`.)

## The shell owns the error boundary

- The shell layout route's `errorElement` catches every page and loader failure under it. It logs the error and renders a panel with the error's `kind` inside the shell, so navigation stays usable.
- A page defines its own error element only when a screen needs one.
- A failure of one part of a page that the rest can do without is shown in that part's place, with its `kind`, and logged. The Player's Embedded player does this: if YouTube's player API can't load, a message takes the embed's place, while the Title and "Back to Library" stay. There is no retry button.
- The root route's `errorElement` is the last resort: an unknown URL, or an error outside the shell.

**Why:** a failed page never takes the whole app down with it, and there is one place that decides how a failure looks.

**Enforcement:** review only. (Convention id: frontend.react.error-boundaries.)

## The UI writes what the user reads

- The storage module returns error codes, plus data where the UI needs it. It never writes text for the user.
- The UI writes the text a user sees, in the branch that handles each code.

**Why:** what a user reads is a UI decision, and keeping it in one layer keeps the wording consistent.

**Enforcement:** review only. (Convention id: errors.neverthrow.user-text-in-ui, adapted: no server, and it doesn't depend on neverthrow.)

## Mode folders hold the screens

- Each mode has one folder: `library/`, `studio/` and `player/`. It holds the mode's pages and its domain components (for example the Cut editor in `studio/`). There are no barrel files.
- A mode may import another mode's files, but never its `.page` files. `shell/` holds the app chrome (layout, error panel, notifications, the "connect this device" prompt) and may import the modes.
- A file holds one component plus its private subcomponents. It is split only when something needs a piece on its own. A modal gets its own file. A form sits next to the page that opens it.
- Domain components compose the UI kit. Nothing domain-aware goes into the kit.

**Why:** the code a feature touches sits in one folder named after the mode the user is in.

**Enforcement:** review, plus the import restrictions on `.page` files (see [Routes are thin](#routes-are-thin-and-screens-dont-know-the-router)). (Convention id: frontend.react.modules-by-domain, adapted: folders are the glossary's modes, with no `modules/` wrapper.)

## Forms are built with the UI kit's form components

- The UI kit's form module exports `useAppForm`, `withForm` and `withFieldGroup` from TanStack Form's `createFormHook`, with field components (`TextField`) and form components (`FormRoot`, `SubmitButton`, `FormErrors`, `FormModal`).
- Feature code never writes its own `<form>` or submit handler: it calls `useAppForm` and renders each field through `form.AppField`.
- Form components are rendered inside `<form.AppForm>`, because TanStack Form attaches them to the form but doesn't provide its context.
- `FormRoot` owns the `<form noValidate>`. It awaits `form.handleSubmit()`, then focuses the first invalid control.
- `SubmitButton` is disabled while the form is submitting, and when its caller says the form can't be submitted yet (`FormModal`'s `submitDisabled`, such as New Project's Create before the video is looked up). A field shows its error once it is touched and invalid. `FormErrors` shows only form-level errors.
- `FormModal` resets the form whenever it closes, however it is closed, and an outside click doesn't dismiss it. A modal's `onSuccess` only closes it: the global invalidation refreshes the data.
- A field is validated with a Zod schema. A control that knows the domain, such as a Fade length, is wired inline with `form.AppField` and the field primitives, not added to the kit.

```tsx
<form.AppForm>
  <form.FormModal open={isOpen} onOpenChange={setIsOpen} title="New Project" submitLabel="Create">
    <form.AppField name="videoUrl">{(field) => <field.TextField label="YouTube URL" />}</form.AppField>
  </form.FormModal>
</form.AppForm>
```

**Why:** every form behaves the same way (submit, errors, focus, reset) with no code for it in each feature.

**Enforcement:** review only. **Intent:** the form components are copied by the scaffold from the reference code listed in [Reference code](reference-code.md). (Convention id: frontend.query-forms.form-components.)

## The UI kit is copied from shadcn, then owned

- Components are copied by hand from the shadcn docs' **Base UI** pages (`https://ui.shadcn.com/docs/components/base/<component>`), in shadcn's default style when the scaffold is built. Never from a Radix or React Aria page.
- A copied file's imports are rewritten to relative paths, for example `cn` from `./cn`. `cn` comes from the `cn` npm package.
- The copied code is linted like the project's own. Fix what Biome reports when the fix is obvious, otherwise ask the owner.
- From then on it is the project's code: edited in place, with no wrapper, and never re-synced with upstream.
- Components are copied when a feature needs them, not ahead of time.
- Icons come from `lucide-react`, one named import per icon.

**Why:** see [ADR 0005](../adr/0005-ui-kit-components-copied-from-shadcn-then-owned.md).

**Enforcement:** review only. (Convention id: frontend.design-system.copy-not-cli, adapted: one folder, relative imports.)

## The app supplies the theme tokens

- Components use shadcn's token classes (`bg-primary`, `text-muted-foreground`, `ring-ring`, …) but define no token.
- `src/styles.css` imports Tailwind and defines the tokens (`:root` and `.dark`, mapped in `@theme inline`).
- A new token is added only when a component needs one, and keeps shadcn's naming.
- No `@source` is needed: the kit sits inside `src/`, which Tailwind scans.

**Why:** the theme lives in one file, and the kit's components stay free of app decisions.

**Enforcement:** review only. (Convention id: frontend.design-system.app-supplies-tokens, adapted: the kit is inside `src/`.)

## The UI kit knows no domain

- Generic UI components (buttons, sliders, timeline primitives, the form components) live in `src/ui-kit/`. That folder depends only on npm packages and its own files.
- They use no glossary term and no data layer. They receive everything through props.
- Domain components, such as the Cut editor, live in the mode folders and compose the kit.
- `ui-kit/` has no subfolders, so "its own files" is exactly `./`.

**Why:** a kit without domain knowledge stays reusable, and testable without the app.

**Enforcement:** `pnpm lint`: a Biome allow-list on `src/ui-kit/**` lets it import only npm packages and `./` files, and bans `@tanstack/react-query` (see [Tooling](tooling.md#import-restrictions)). No glossary terms is review only. (Convention ids: universal.frontend.domain-free-ui-kit; frontend.design-system.domain-free, adapted: one flat folder.)
