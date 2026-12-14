# Testing

Back to the [architecture overview](../../ARCHITECTURE.md) · [glossary](../../GLOSSARY.md)

What gets tested, and how. Tests run on Vitest with `pnpm test` (see [Tooling](tooling.md#commands)). There are no end-to-end tests yet (see [Revisit later](../../ARCHITECTURE.md#revisit-later)). The module boundaries tests rely on are in [Code conventions](code-conventions.md).

## Edit rules are pure functions, and UI tests are kept for logic

- The rules for applying Edits live in pure functions, with no dependency on the UI, the YouTube player or the storage module. They cover: a Cut wins over a Volume change in the same range, the level is 1 outside Volume changes, how a Fade shapes the level, and turning a Project's Edits into what the player must do at a given time.
- Those functions are unit-tested thoroughly, edge cases included. Examples: a Cut that covers part of a Fade, and an Edit at the very start or end of the Source video.
- Component tests only cover logic-heavy UI pieces, such as shared hooks, the timeline's editing behaviour and error handling. Pages, route files and app chrome get none.
- Elements are located by role and accessible name (see [Locate elements by role and accessible name](#locate-elements-by-role-and-accessible-name)).
- The storage module is faked at its boundary with typed functions. Tests never call GitHub.

**Why:** with no server, all of the app's logic runs in the browser. Keeping the rules pure makes them cheap to test exhaustively and keeps UI tests few.

**Enforcement:** review only. (Convention id: universal.testing.ui-logic-only, adapted: the logic runs in the browser, not on a server.)

## Test from the outside, and assert the resulting state

- A module is tested through its public functions. Its private helpers get no tests of their own.
- A test of the storage module asserts both what the call returns **and** what the fake data repo now holds.
- One test file per source file. It exercises only that file's public functions. State a test needs is seeded directly into the fake, never by calling another public function.
- Errors are asserted on their code, as the UI receives them.

Example: saving a Project returns its new version, and afterwards the fake data repo holds the Project file with the new Edits. Saving over a newer version returns the "someone else saved first" code and leaves the file untouched.

**Why:** tests that don't know a module's internals survive refactors, and asserting the stored state catches writes the return value doesn't show.

**Enforcement:** review only. (Convention id: universal.testing.from-the-outside, adapted: no server, so public functions stand in for endpoints.)

## Fakes only at the external-effect modules

- Tests never call GitHub or YouTube.
- The storage module's own tests run against an in-memory fake of GitHub's HTTP API, a fresh one per test.
- Every other test uses the fake implementations of the storage module and the YouTube module (see [Code conventions](code-conventions.md#each-kind-of-external-effect-goes-through-one-module)). Tests script their failures: token rejected, someone else saved first, offline.
- Nothing else is mocked. The Edit rules always run for real.
- Seeding uses plain data. Test factories exist only once the owner approves them.

**Why:** fakes at the boundaries keep tests fast and isolated, and nothing gets an extra layer just to be mocked.

**Enforcement:** review only. (Convention id: universal.testing.real-dependencies, adapted: no database or filesystem, so the external effects are the only fakes.)

## Tests sit next to their source

- A test file sits next to the file it tests, with the same name plus the test role: `apply-edits.ts` is tested by `apply-edits.test.ts`.
- No `__tests__` folders, no coverage target, no git hook for tests.

**Why:** a file's tests are found without searching, and they move with it.

**Enforcement:** review only. (Convention id: universal.testing.colocated.)

## Shared code gets its own tests

Code used by several callers has its own tests, in addition to its callers' tests. Pure code gets plain unit tests.

**Why:** a change made for one caller can break the others.

**Enforcement:** review only. (Convention id: universal.testing.shared-code-tests.)

## No injected clock or id generator

- No clock, id generator or logger is injected just for testability. Tests assert generated values by their shape.
- Playback time is not a clock. It comes from the YouTube module and is passed to the Edit rules as an argument. The Edit rules never read the time themselves.
- Fake timers are used only where time must move, such as a polling loop that follows the player.

**Why:** less plumbing in every feature, while the one piece of logic that depends on time stays pure.

**Enforcement:** review only. (Convention id: universal.testing.no-injected-clock, adapted: playback time is an input to the Edit rules.)

## Tests render through the app's own root

- The app has one root that builds the storage module and the YouTube module and provides them to the UI.
- One test helper renders a component through that same root, with the fake modules plugged in, and returns the fakes for seeding and assertions.
- The helper cleans up after itself. Tests never wire providers by hand.

**Why:** tests then exercise the real wiring, including the central error handling, and setup is identical everywhere.

**Enforcement:** review only. (Convention id: universal.testing.harness-through-composition-root, adapted: a single-page app's root instead of a server's.)

## Component tests run in jsdom with Testing Library

- Vitest has two projects, set in `vite.config.ts`: `*.test.ts` files run in Node, `*.test.tsx` files run in jsdom. A test that needs the DOM without rendering a component, such as the YouTube fake's, also takes `.test.tsx`.
- Component tests use `@testing-library/react` and `@testing-library/user-event`, and render through the app-root helper above (`app-root.test-support.tsx`), which builds a fresh `QueryClient` and router per test with `retry: false`.
- `cleanup()` runs after each test once, in the jsdom project's setup file, because Vitest's globals are off.
- Switch a test to Vitest Browser Mode only when it needs real layout, such as positions on the timeline. jsdom doesn't lay anything out.
- A component that renders a `Link` gets `react-router` mocked, with `Link` replaced by a plain `<a href>`. The test asserts the link's role, name and `href`, never the navigation. Tests never use `MemoryRouter`.

```tsx
vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Link: (props: { to: string; className?: string; children: ReactNode }) => (
    <a href={props.to} className={props.className}>{props.children}</a>
  ),
}));
```

**Why:** jsdom is fast and enough for logic. A component under test needs `Link` only to render its `href`, not a router, and the folder rules keep the router's other APIs out of components anyway.

**Enforcement:** review only. (Convention ids: testing.ui.jsdom-testing-library, adapted: two Vitest projects, the app-root helper, cleanup in a setup file; testing.ui.mock-link.)

## Locate elements by role and accessible name

- Tests find elements the way a user or a screen reader does: by role and accessible name, such as `getByRole("button", { name: "Save" })` or `findByRole("row", { name: /Rain on a tin roof/ })`.
- When several elements match, the test narrows the search with `within(...)` instead of switching to another kind of query.
- A `data-testid` is used only for an element with no meaningful role, such as a segment drawn on the Studio's timeline, or where `within` gets awkward.

```tsx
const row = await screen.findByRole("row", { name: /Rain on a tin roof/ });
await user.click(within(row).getByRole("link", { name: "Play" }));
```

**Why:** these queries test what the user sees, they survive markup changes, and they push components towards accessible markup (labelled buttons, headings, tables with rows).

**Enforcement:** review only. (Convention id: testing.ui.locators.)
