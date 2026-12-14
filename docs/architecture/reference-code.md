# Reference code (temporary)

Back to the [architecture overview](../../ARCHITECTURE.md) · [glossary](../../GLOSSARY.md)

**Temporary.** This file is the only place allowed to point into the `ai-convention-registry/` submodule. It lists the registry's reference files to copy when the scaffold is built. Delete this file, and its row in `ARCHITECTURE.md`, when the registry is removed after the scaffold.

Nothing is left to copy: the last row, the UI kit's form components, was copied into `src/ui-kit/` with the "connect this device" setup screen. Don't copy from the registry again.

## Excluding the submodule from the checks

While the submodule exists, the scaffold keeps it out of the done commands. These two exclusions are not in [Tooling](tooling.md), which describes the project without the submodule. Remove them in the same change that deletes this file.

- `biome.json`: exclude the folder in `files.includes` (`"!ai-convention-registry"`).
- `lint:docs`: append `--ignore-pattern ai-convention-registry` to the `remark` command.
