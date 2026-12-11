# React Router runs in data mode, with hash history

The app routes with React Router v8 in **data mode**: `createHashRouter`, a route table written by hand, and `loader`s that warm the query cache. Hash routing is required because GitHub Pages can't send every path to the single-page app ([ADR 0001](0001-static-site-with-projects-in-a-private-github-repo.md)). We considered React Router's **framework mode**, which adds generated route types and a typed `href`, but it only supports browser history, so it can't do hash routing. We also considered **TanStack Router**, which types params and links without code generation and supports hash history, but it is newer to the owner and its conventions would have to be written from scratch. Data mode keeps a familiar router with hash history. Its cost is untyped params and no generated `href`.

## Consequences

- The route table is `src/router.tsx`, built by `createAppRouter({ storage, queryClient })` in the app root, so loaders get both by closure.
- Params arrive as `string | undefined`. Route files parse them before passing them to a page as plain props.
- URLs are built by the functions in `src/urls.ts`, never written as string literals in components.
- There is no `react-router.config.ts`, no Vite plugin for the router and no generated `+types`.
- The full rules are in [Frontend](../architecture/frontend.md).
