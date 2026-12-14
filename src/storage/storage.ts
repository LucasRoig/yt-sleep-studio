import type { ResultAsync } from "neverthrow";
import type { Project } from "#src/projects/project";
import type { parseProjectFile } from "#src/projects/project-file";
import type { ExtractErr } from "#src/results/merge-result";

/**
 * The storage module's contract: the only way the app reads Projects from the data repo. Callers
 * pass Project ids, never paths, and get back domain values or error values.
 *
 * Read side only for now. Writes, connect and Disconnect come with the features that need them.
 */
export type Storage = {
  /** Every Project in the data repo, plus one entry per Project file that doesn't parse. */
  loadLibrary: () => ResultAsync<
    Library,
    | { kind: "TOKEN_REJECTED"; cause?: unknown }
    | { kind: "REPO_NOT_FOUND"; cause?: unknown }
    | { kind: "RATE_LIMITED"; cause?: unknown }
    | { kind: "NETWORK_ERROR"; cause?: unknown }
    | { kind: "UNEXPECTED_ERROR"; cause?: unknown }
  >;
  /** One Project by id, with its version: the opaque token a later save sends back. */
  loadProject: (
    projectId: string,
  ) => ResultAsync<
    { project: Project; version: string },
    | { kind: "PROJECT_NOT_FOUND"; cause?: unknown }
    | ProjectFileError
    | { kind: "TOKEN_REJECTED"; cause?: unknown }
    | { kind: "REPO_NOT_FOUND"; cause?: unknown }
    | { kind: "RATE_LIMITED"; cause?: unknown }
    | { kind: "NETWORK_ERROR"; cause?: unknown }
    | { kind: "UNEXPECTED_ERROR"; cause?: unknown }
  >;
};

/** The Library as read: the Projects that parse, and the files that don't, reported once each. */
export type Library = {
  projects: Project[];
  unreadableFiles: {
    projectId: string;
    error: ProjectFileError;
  }[];
};

/** Why a Project file doesn't parse: the kinds the Project file module returns. */
type ProjectFileError = {
  kind: ExtractErr<ReturnType<typeof parseProjectFile>>["kind"];
  cause?: unknown;
};
