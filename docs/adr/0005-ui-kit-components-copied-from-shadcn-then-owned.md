# UI kit components are copied by hand from shadcn's Base UI docs, then owned

The UI kit's components are copied by hand from the **Base UI** pages of the shadcn docs, in shadcn's default style when the scaffold is built. From then on they are the project's own code: edited in place and never re-synced with upstream. We considered the **shadcn CLI**, which writes the same files but also rewrites config and pulls in alias paths this project doesn't allow, and **wrapper components** around an untouched copy, which double every component for no gain in a one-person project. Copying by hand keeps every line visible to lint and review, and nothing outside the kit's folder changes when a component is added.

## Consequences

- No shadcn CLI and no `components.json`.
- Components come from the Base UI pages only, never the Radix or React Aria pages. Primitives from different libraries are never mixed.
- A copied file's imports are rewritten to relative paths. The docs' `@/components/ui/*` and `@/lib/utils` paths never survive.
- Copied code is linted like the project's own. Fix what Biome reports when the fix is obvious, otherwise ask the owner. No rule is disabled for it.
- Components are copied when a feature needs them, not ahead of time.
- The full rules are in [Frontend](../architecture/frontend.md#the-ui-kit-is-copied-from-shadcn-then-owned).
