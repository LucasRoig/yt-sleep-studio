# Storage

Back to the [architecture overview](../../ARCHITECTURE.md) · [glossary](../../GLOSSARY.md)

How Projects are laid out in the data repo, and how the storage module reads and writes them through GitHub's REST API. Why the data repo exists at all is in [ADR 0001](../adr/0001-static-site-with-projects-in-a-private-github-repo.md). Why each Project is its own file is in [ADR 0003](../adr/0003-one-json-file-per-project-upgraded-when-read.md). The storage module is the only code that calls GitHub or local storage (see [Code conventions](code-conventions.md#each-kind-of-external-effect-goes-through-one-module)).

## The owner creates the data repo by hand

The app never creates the data repo. Creating a repo needs the Administration permission, and the token deliberately lacks it. Once, before the first use:

1. Create a **private** repository on GitHub, initialized with a README, so it has a default branch.
2. Create a fine-grained personal access token limited to that one repository, with **Contents: read and write** and nothing else.
3. Open the app and enter the token and the repo as `owner/name` on the setup screen.

The app writes only under `projects/`. The README and anything else in the repo are left alone.

**Why:** the token can then reach nothing but the Projects. A repo created by hand is a one-time step, and keeping it out of the app saves a broad permission.

**Enforcement:** the token's own permissions. GitHub refuses anything else.

## Each device connects once, at runtime

- The data repo's owner and name are entered at runtime, never built into the app. The setup screen asks for the token and the repo (`owner/name`) together.
- Before storing anything, the storage module checks both with one call, `GET /repos/{owner}/{name}`. Only when it succeeds are both kept in this browser's local storage.
- After setup:
  - A rejected token (401) asks for the token again and keeps the repo.
  - A 404 asks for both again. GitHub also answers 404 when the token can't reach the repo, so the app can't tell a wrong name from a wrong token.
- One **Disconnect** action clears the token and the repo from this browser and returns to the setup screen. Pointing the app at another repo means disconnecting first.
- The app shows nothing about Projects until both are present and accepted.

**Why:** nothing about the data repo lives in the public build, and the same build works for any data repo.

**Enforcement:** review only. Only the storage module touches local storage (the `effects-in-their-modules` plugin, see [Tooling](tooling.md#biome-plugins)).

## One file per Project

- Each Project is one file, `projects/<project-id>.json`. There is no index file and no single Library file.
- The Project id is a random UUID made in the browser with `crypto.randomUUID()` when the Project is created. It never changes, even when the Title does. It is both the file name and the id in the Player URL (`#/play/<project-id>`).
- The Library is read by listing `projects/` and then reading every Project file in parallel. A missing `projects/` folder (404) reads as an empty Library, and the first save creates the folder.
- A file in the Library that doesn't parse is reported once as an error value. The other Projects still show.
- A file the listing names but that is gone when read (deleted meanwhile, or a stale listing) is left out of the Library, with no error. Any other failure to read a file fails the whole Library.

**Why:** a save rewrites one small file, so saves of different Projects on two devices never conflict, and each Project's history is its own file's history. An index file would need two writes per save that can drift apart. See [ADR 0003](../adr/0003-one-json-file-per-project-upgraded-when-read.md).

**Enforcement:** review only. Callers pass a Project id, never a path (see [Code conventions](code-conventions.md#each-kind-of-external-effect-goes-through-one-module)).

## The Project file format

- JSON, pretty-printed with 2 spaces and ending with a newline, so each commit's diff is readable.
- Fields: `formatVersion`, `id`, `title`, `videoId` (the Source video's YouTube id) and `edits`. Each Edit is tagged by `kind`, like the domain types (see [Code conventions](code-conventions.md#new-variants-break-compilation-everywhere-they-arent-handled)).
- Times are **integer milliseconds** of the Source video. Floats would put noise like `12.300000001` into the diffs.
- The Title is prefilled with the YouTube video's title when the Project is created, and the user can change it. It is never empty and has no spaces around it: the schema refuses such a file on read and on write, and the form trims what the user typed.
- The Project file module parses the file with a Zod schema on read and validates it on write (see [Stored Project files are parsed, never trusted](code-conventions.md#stored-project-files-are-parsed-never-trusted)).

Example (the schema of each version is in [`project-file.ts`](../../src/projects/project-file.ts)):

```json
{
  "formatVersion": 1,
  "id": "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84",
  "title": "Rain on a tin roof, 10 hours",
  "videoId": "dQw4w9WgXcQ",
  "edits": [
    { "kind": "cut", "startMs": 0, "endMs": 42000 },
    { "kind": "volume-change", "startMs": 600000, "endMs": 900000, "level": 0.4, "fadeMs": 5000 }
  ]
}
```

**Why:** the data repo is also read by people, in commit diffs and when fixing a file by hand.

**Enforcement:** the Zod schema, on every read and write.

## Older files are upgraded when read

- One module, the Project file module, owns the file format and every version of it. Nothing else knows a file's shape.
- On read, it parses the file according to its `formatVersion` and upgrades it step by step (1 → 2 → 3 …) to the current version. Each step is a pure function, unit-tested.
- An upgraded file is **not** written back when read. It is written in the current version at its next save, so opening a Project in the Player never creates a commit.
- A file whose `formatVersion` is newer than the app knows (for example a phone running an old cached build) is an error value, "file from a newer version of the app". The app never guesses at it.
- Changing the format means adding a version and its upgrade step, never editing an existing version's schema.

**Why:** the data repo holds files written by every past version of the app, and by hand. Upgrading on read keeps old files usable without a migration run. Not writing back keeps reads free of side effects.

**Enforcement:** review only.

## Saving, and a save that hits a newer version

- Every read returns the file's `sha` along with the Project: this is the Project's **version**. The UI treats it as opaque.
- A save sends the version it started from. GitHub refuses the write with 409 Conflict when the file has changed since. The storage module returns the "someone else saved first" error value and leaves the file untouched.
- The Studio then offers two choices, with no automatic merge:
  - **Reload**: discard my unsaved changes and show the saved Project.
  - **Overwrite**: keep my changes. The app reads the current version and saves again on top of it.
- After a successful save, the module keeps the new `sha` from the write's response. It never reads the file again to learn its version: a GitHub read can be up to about 60 seconds stale and would cause a false conflict.
- Deleting a Project sends its version too, and a conflict is handled the same way.

**Why:** there is one user, so the "someone else" is almost always the same person on another device. They know which version they want, so the app asks instead of merging.

**Enforcement:** tested on the fake storage module: saving over a newer version returns the conflict and leaves the file untouched (see [Testing](testing.md)).

## Calling GitHub's API

- The storage module calls GitHub with **ky**. No other code imports `ky` or calls `fetch`, and no Octokit.
- It uses five calls: check the repo (`GET /repos/{owner}/{name}`), list `projects/`, get a file, put a file, delete a file (the Contents API). Creating a Project is a put with no `sha`. Saving one sends the version it started from as `sha`.
- A 403 on a write that isn't a rate limit is "token can't write": the token lacks Contents write permission.
- Every read uses `cache: "no-store"`, so the browser's HTTP cache can't hide a write that just happened (see [Frontend](frontend.md)).
- File content is base64-encoded and decoded as **UTF-8**, so Titles with accents survive the round trip.
- Reads keep ky's default retries. Writes (PUT and DELETE) are **never retried**: if a save's response is lost (a 502 or a timeout) after GitHub committed it, a retry would send the old version and get a false conflict.
- ky throws on HTTP errors, so each call is wrapped once with `ResultAsync.fromPromise` and every failure becomes an error value (see [Code conventions](code-conventions.md#errors)). The values the UI receives: token rejected, repo not found or not reachable, token can't write, someone else saved first, rate-limited, offline, file doesn't parse, file from a newer version of the app.

**Why:** five endpoints don't need a GitHub client library. ky adds retries, timeouts and JSON handling over `fetch` without hiding the requests.

**Enforcement:** the calls are in [`github-storage.ts`](../../src/storage/github-storage.ts). The `effects-in-their-modules` Biome plugin bans `fetch` and importing `ky` outside the storage module (see [Tooling](tooling.md#biome-plugins)).

## Commit messages

Each write is one commit on the data repo's default branch, authored by the token's owner (GitHub's default):

- `Create "<Title>" (<project-id>)`
- `Update "<Title>" (<project-id>)`
- `Delete "<Title>" (<project-id>)`

**Why:** the data repo's history reads as a log of what happened to which Project, and the id still finds the file after a rename.

**Enforcement:** the storage module builds the message. Callers never pass one.
