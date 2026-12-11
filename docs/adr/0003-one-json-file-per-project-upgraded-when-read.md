# Each Project is one JSON file in the data repo, and older formats are upgraded when read

Each Project is stored as its own file, `projects/<project-id>.json`, named by a random UUID that never changes. The Library is built by listing that folder and reading every file in parallel. The file carries a `formatVersion`, and one module owns every version of the format: it upgrades an older file step by step when reading it, and the upgraded file is written only at the next save. We considered one file for the whole Library (rejected: every save rewrites every Project, and saves of different Projects on two devices conflict), and an index file beside the Project files (rejected: each save needs two writes that can drift apart). We also considered writing upgraded files back when read (rejected: opening a Project in the Player would create commits) and running a one-off migration over the data repo (rejected: the app has no server to run it, and hand-edited files would escape it). One file per Project wins because each save touches one small file, conflicts are limited to the Project actually being edited, and each Project's history is its file's history.

## Consequences

- The Project id is made in the browser with `crypto.randomUUID()`. It is both the file name and the id in `#/play/<project-id>`. Renaming a Project's Title never moves its file.
- Reading the Library costs one call to list `projects/` plus one call per Project. See [Revisit later](../../ARCHITECTURE.md#revisit-later) for when to batch this.
- A missing `projects/` folder is an empty Library. The first save creates it.
- Changing the file format means adding a version and its upgrade step. An existing version's schema is never edited.
- A file with a newer `formatVersion` than the app knows is an error value, never guessed at.
- A save conflict concerns only the Project being saved. See [Storage](../architecture/storage.md#saving-and-a-save-that-hits-a-newer-version).
