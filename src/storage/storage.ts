import type { ResultAsync } from "neverthrow";
import type { Project } from "#src/projects/project";
import type { parseProjectFile } from "#src/projects/project-file";
import type { ExtractErr } from "#src/results/merge-result";

/**
 * The storage module's contract: the only way the app reads Projects from the data repo. Callers
 * pass Project ids, never paths, and get back domain values or error values.
 *
 * Writes come with the features that need them.
 */
export type Storage = {
  /**
   * Checks the token and the data repo with GitHub, then keeps both on this device. Nothing is kept
   * when the check fails.
   */
  connect: (
    connection: Connection,
  ) => ResultAsync<
    undefined,
    | { kind: "TOKEN_REJECTED"; cause?: unknown }
    | { kind: "REPO_NOT_FOUND"; cause?: unknown }
    | { kind: "RATE_LIMITED"; cause?: unknown }
    | { kind: "NETWORK_ERROR"; cause?: unknown }
    | { kind: "UNEXPECTED_ERROR"; cause?: unknown }
  >;
  /**
   * Writes a new Project file, in one commit. Never retried. Returns the new file's version: the
   * opaque token a later save sends back.
   */
  createProject: (
    project: Project,
  ) => ResultAsync<
    { version: string },
    | { kind: "PROJECT_INVALID"; cause?: unknown }
    | { kind: "TOKEN_REJECTED"; cause?: unknown }
    | { kind: "TOKEN_CANT_WRITE"; cause?: unknown }
    | { kind: "REPO_NOT_FOUND"; cause?: unknown }
    | { kind: "RATE_LIMITED"; cause?: unknown }
    | { kind: "NETWORK_ERROR"; cause?: unknown }
    | { kind: "UNEXPECTED_ERROR"; cause?: unknown }
  >;
  /** The data repo this device is connected to, or `undefined` when it isn't connected. */
  connectedRepo: () => DataRepo | undefined;
  /** Disconnect: forgets the token and the data repo on this device. */
  disconnect: () => void;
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

/** The private GitHub repo that holds the Projects, as `owner/name`. */
export type DataRepo = { owner: string; name: string };

/** What a device needs to reach its data repo: the repo, and a token limited to it. */
export type Connection = DataRepo & { token: string };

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
