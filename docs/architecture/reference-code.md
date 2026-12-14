# Reference code (temporary)

Back to the [architecture overview](../../ARCHITECTURE.md) · [glossary](../../GLOSSARY.md)

**Temporary.** This file is the only place allowed to point into the `ai-convention-registry/` submodule. It lists the registry's reference files to copy when the scaffold is built. Delete this file, and its row in `ARCHITECTURE.md`, when the registry is removed after the scaffold.

Each row names the registry path, the convention it supports and the wiring it needs.

| Registry path | Convention | Wiring |
|---|---|---|
| `ai-convention-registry/reference/react-label-with-ai/design-system/components/form/src/` | [Forms are built with the UI kit's form components](frontend.md#forms-are-built-with-the-ui-kits-form-components) | Copy `form-contexts.ts`, `form-errors.tsx`, `form-modal.tsx`, `form-root.tsx`, `submit-button.tsx`, `text-field.tsx` and `use-app-form.ts` flat into `src/ui-kit/`. Drop `index.ts` (no barrel files). In `use-app-form.ts`, register only `TextField`: the other field components weren't copied, so add them when a form needs them. Rewrite the `@design-system/*` imports to relative ones: `cn` to `./cn`, `Button`, `Input` and `FieldError` to the shadcn Base UI `button`, `input` and `field` components copied into `src/ui-kit/` first, and `@design-system/modal` to the shadcn Base UI `dialog` component. Depends on `@tanstack/react-form` and `react`. |

## Excluding the submodule from the checks

While the submodule exists, the scaffold keeps it out of the done commands. These two exclusions are not in [Tooling](tooling.md), which describes the project without the submodule. Remove them in the same change that deletes this file.

- `biome.json`: exclude the folder in `files.includes` (`"!ai-convention-registry"`).
- `lint:docs`: append `--ignore-pattern ai-convention-registry` to the `remark` command.
