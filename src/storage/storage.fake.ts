import { ok, type Result, ResultAsync } from "neverthrow";
import type { Project } from "#src/projects/project";
import { parseProjectFile, serializeProjectFile } from "#src/projects/project-file";
import { errorWithCause } from "#src/results/error-with-cause";
import { asResult, type ExtractErr } from "#src/results/merge-result";
import { simpleError } from "#src/results/simple-error";
import type { DataRepo, Library, Storage } from "./storage";

/** The Project files `pnpm dev` starts with, keyed by Project id. */
export const SAMPLE_PROJECT_FILES: Record<string, unknown> = {
  "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84": {
    formatVersion: 1,
    id: "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84",
    title: "Rain on a tin roof, 10 hours",
    videoId: "dQw4w9WgXcQ",
    edits: [
      { kind: "cut", startMs: 0, endMs: 42000 },
      { kind: "volume-change", startMs: 600000, endMs: 900000, level: 0.4, fadeMs: 5000 },
    ],
  },
  "b7e2c4d9-1a3f-4c58-9e0b-6d2f8a1c3e57": {
    formatVersion: 1,
    id: "b7e2c4d9-1a3f-4c58-9e0b-6d2f8a1c3e57",
    title: "Pluie d'été sur la forêt — ambiance à écouter",
    videoId: "jfKfPfyJRdk",
    edits: [{ kind: "volume-change", startMs: 0, endMs: 120000, level: 0.6, fadeMs: 10000 }],
  },
  "5a9c1e7f-2b4d-4f60-8c3a-0e1d7b9f2a46": {
    formatVersion: 1,
    id: "5a9c1e7f-2b4d-4f60-8c3a-0e1d7b9f2a46",
    title: "Ocean waves at night",
    videoId: "bn9F19Hi1Lk",
    edits: [],
  },
};

/** The error values a function of the storage contract can return. */
type ErrorOf<F extends keyof Storage> = ExtractErr<Awaited<ReturnType<Storage[F]>>>;

/**
 * The storage module in memory, for tests and `pnpm dev`. It is seeded with raw Project files keyed
 * by Project id, so a test can seed a file that doesn't parse. It starts connected to a sample data
 * repo unless `connected` is false, and accepts any token. `failWith` scripts a failure.
 */
export function createFakeStorage(
  files: Record<string, unknown> = SAMPLE_PROJECT_FILES,
  { connected = true }: { connected?: boolean } = {},
) {
  let repo: DataRepo | undefined = connected
    ? { owner: "owner", name: "sample-data-repo" }
    : undefined;
  const stored = new Map(
    Object.entries(files).map(([projectId, content]) => [
      projectId,
      { content, version: crypto.randomUUID() },
    ]),
  );

  function loadLibrary() {
    // The real module can't reach the data repo without a connection either.
    if (repo === undefined) {
      return simpleError("TOKEN_REJECTED");
    }
    const library: Library = { projects: [], unreadableFiles: [] };
    for (const [projectId, file] of stored) {
      const project = parseProjectFile(file.content);
      if (project.isErr()) {
        library.unreadableFiles.push({ projectId, error: project.error });
      } else {
        library.projects.push(project.value);
      }
    }
    return ok(library);
  }

  function loadProject(projectId: string) {
    if (repo === undefined) {
      return simpleError("TOKEN_REJECTED");
    }
    const file = stored.get(projectId);
    if (file === undefined) {
      return simpleError("PROJECT_NOT_FOUND");
    }
    const project = parseProjectFile(file.content);
    if (project.isErr()) {
      return project;
    }
    return ok({ project: project.value, version: file.version });
  }

  function createProject(project: Project) {
    if (repo === undefined) {
      return simpleError("TOKEN_REJECTED");
    }
    // The real module validates the Project the same way before writing it.
    const text = serializeProjectFile(project);
    if (text.isErr()) {
      return text;
    }
    const version = crypto.randomUUID();
    stored.set(project.id, { content: JSON.parse(text.value), version });
    return ok({ version });
  }

  const failures: { [F in keyof Storage]?: ErrorOf<F> } = {};

  const storage: Storage = {
    connect: ({ owner, name }) => {
      const failed = failure(failures.connect);
      if (failed === undefined) {
        repo = { owner, name };
      }
      return asResultAsync(failed ?? ok(undefined));
    },
    createProject: (project) =>
      asResultAsync(failure(failures.createProject) ?? createProject(project)),
    connectedRepo: () => repo,
    disconnect: () => {
      repo = undefined;
    },
    loadLibrary: () => asResultAsync(failure(failures.loadLibrary) ?? loadLibrary()),
    loadProject: (projectId) =>
      asResultAsync(failure(failures.loadProject) ?? loadProject(projectId)),
  };
  return {
    ...storage,
    /** Makes every later call of `functionName` return `error`, until `failWith` is called again. */
    failWith<F extends keyof Storage>(functionName: F, error: ErrorOf<F> | undefined) {
      Object.assign(failures, { [functionName]: error });
    },
  };
}

/** The scripted failure as an `Err`, or `undefined` when none is scripted. */
const failure = <E extends { kind: string; cause?: unknown }>(error: E | undefined) =>
  error === undefined ? undefined : errorWithCause(error.kind as E["kind"], error.cause);

/** A Result the fake already has, returned as the contract's `ResultAsync`. */
const asResultAsync = <R extends Result<unknown, unknown>>(result: R) =>
  new ResultAsync(Promise.resolve(asResult(result)));
