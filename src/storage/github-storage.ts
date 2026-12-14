import { getLogger } from "@logtape/logtape";
import ky, { isHTTPError, isNetworkError, isTimeoutError, type Options } from "ky";
import { ok, Result, ResultAsync } from "neverthrow";
import { match, P } from "ts-pattern";
import { z } from "zod";
import type { Project } from "#src/projects/project";
import { parseProjectFile, serializeProjectFile } from "#src/projects/project-file";
import { errorWithCause } from "#src/results/error-with-cause";
import { asResult } from "#src/results/merge-result";
import { simpleError } from "#src/results/simple-error";
import type { Connection, Library, Storage } from "./storage";

const logger = getLogger(["app", "storage"]);

/** The local storage key that holds this device's connection, as JSON. */
export const CONNECTION_KEY = "yt-sleep-studio.connection";

/** The part of the browser's local storage the module uses. */
type LocalStorage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

/**
 * The storage module on a GitHub data repo, through GitHub's REST API, starting from the device's
 * connection read by `readDeviceConnection()`. Without a connection, every read answers "token
 * rejected", which asks the user to connect this device. Connect and Disconnect keep local storage
 * in step.
 *
 * `localStorage` and `fetch` replace the browser's, for tests against the in-memory GitHub fake.
 */
export function createGitHubStorage({
  connection: initialConnection,
  localStorage = globalThis.localStorage,
  fetch,
}: {
  connection: Connection | undefined;
  localStorage?: LocalStorage;
  fetch?: Options["fetch"];
}) {
  let connection = initialConnection;
  let api = connection === undefined ? undefined : createClient(connection, fetch);

  /** One GET, its response checked against `schema`. Reads keep ky's default retries. */
  async function get<T>(path: string, schema: z.ZodType<T>) {
    if (api === undefined) {
      return simpleError("TOKEN_REJECTED");
    }
    const response = await ResultAsync.fromPromise(api.get(path).json(schema), (cause) => cause);
    if (response.isErr()) {
      return requestFailure(response.error);
    }
    return ok(response.value);
  }

  /**
   * One PUT of a file through the Contents API, never retried: if GitHub committed it but the
   * response was lost, a retry would get a false conflict. Returns the file's new sha.
   */
  async function put(path: string, body: { message: string; content: string; sha?: string }) {
    if (api === undefined) {
      return simpleError("TOKEN_REJECTED");
    }
    const response = await ResultAsync.fromPromise(
      api.put(path, { json: body, retry: 0 }).json(writeSchema),
      (cause) => cause,
    );
    if (response.isErr()) {
      const failure = requestFailure(response.error);
      // Not a rate limit: the token lacks the Contents write permission.
      if (
        failure.error.kind === "UNEXPECTED_ERROR" &&
        isHTTPError(response.error) &&
        response.error.response.status === 403
      ) {
        return errorWithCause("TOKEN_CANT_WRITE", response.error);
      }
      return failure;
    }
    return ok(response.value.content.sha);
  }

  async function createProject(project: Project) {
    const text = serializeProjectFile(project);
    if (text.isErr()) {
      return text;
    }
    const sha = await put(projectPath(project.id), {
      message: `Create "${project.title}" (${project.id})`,
      content: encodeFileContent(text.value),
    });
    if (sha.isErr()) {
      if (sha.error.kind === "NOT_FOUND") {
        // A PUT answers 404 only when the repo itself can't be reached.
        return errorWithCause("REPO_NOT_FOUND", sha.error.cause);
      }
      return errorWithCause(sha.error.kind, sha.error.cause);
    }
    return ok({ version: sha.value });
  }

  async function connect(candidate: Connection) {
    const client = createClient(candidate, fetch);
    // Reading the repo itself checks both the token and the repo in one call.
    const repo = await ResultAsync.fromPromise(client.get(repoUrl(candidate)), (cause) => cause);
    if (repo.isErr()) {
      const failure = requestFailure(repo.error);
      if (failure.error.kind === "NOT_FOUND") {
        // GitHub also answers 404 when the token can't reach the repo.
        return errorWithCause("REPO_NOT_FOUND", failure.error.cause);
      }
      return errorWithCause(failure.error.kind, failure.error.cause);
    }
    const stored = storeConnection(localStorage, candidate);
    if (stored.isErr()) {
      return errorWithCause("UNEXPECTED_ERROR", stored.error);
    }
    connection = candidate;
    api = client;
    return ok(undefined);
  }

  function disconnect() {
    connection = undefined;
    api = undefined;
    const removed = removeConnection(localStorage);
    if (removed.isErr()) {
      // Nothing can be stored either, so the next start finds no connection.
      logger.warn("Couldn't clear the connection from local storage.", { error: removed.error });
    }
  }

  async function readProjectFile(projectId: string) {
    const file = await get(projectPath(projectId), fileSchema);
    if (file.isErr()) {
      if (file.error.kind === "NOT_FOUND") {
        return errorWithCause("PROJECT_NOT_FOUND", file.error.cause);
      }
      return errorWithCause(file.error.kind, file.error.cause);
    }
    const raw = decodeFileContent(file.value.content);
    if (raw.isErr()) {
      return errorWithCause("PROJECT_FILE_INVALID", raw.error);
    }
    const project = parseProjectFile(raw.value);
    if (project.isErr()) {
      return project;
    }
    return ok({ project: project.value, version: file.value.sha });
  }

  async function loadLibrary() {
    const listing = await get("contents/projects", listingSchema);
    if (listing.isErr()) {
      // GitHub answers 404 for a folder with no file in it: the first save creates `projects/`.
      if (listing.error.kind === "NOT_FOUND") {
        return ok(emptyLibrary());
      }
      return errorWithCause(listing.error.kind, listing.error.cause);
    }
    const projectIds = listing.value
      .filter((entry) => entry.type === "file" && entry.name.endsWith(".json"))
      .map((entry) => entry.name.slice(0, -".json".length));
    const files = await Promise.all(
      projectIds.map(async (projectId) => ({ projectId, file: await readProjectFile(projectId) })),
    );

    const library = emptyLibrary();
    for (const { projectId, file } of files) {
      if (file.isOk()) {
        library.projects.push(file.value.project);
        continue;
      }
      const failure = match(file.error)
        .with({ kind: P.union("PROJECT_FILE_INVALID", "PROJECT_FILE_FROM_NEWER_APP") }, (error) => {
          library.unreadableFiles.push({ projectId, error });
          return undefined;
        })
        // Named by the listing but gone when read: deleted meanwhile, or the listing was stale.
        .with({ kind: "PROJECT_NOT_FOUND" }, () => undefined)
        .with(
          { kind: P.union("TOKEN_REJECTED", "RATE_LIMITED", "NETWORK_ERROR", "UNEXPECTED_ERROR") },
          (error) => errorWithCause(error.kind, error.cause),
        )
        .exhaustive();
      if (failure !== undefined) {
        return failure;
      }
    }
    return ok(library);
  }

  const storage: Storage = {
    connect: (candidate) => new ResultAsync(connect(candidate).then(asResult)),
    createProject: (project) => new ResultAsync(createProject(project).then(asResult)),
    connectedRepo: () =>
      connection === undefined ? undefined : { owner: connection.owner, name: connection.name },
    disconnect,
    loadLibrary: () => new ResultAsync(loadLibrary().then(asResult)),
    loadProject: (projectId) => new ResultAsync(readProjectFile(projectId).then(asResult)),
  };
  return storage;
}

/** A Project file's path in the Contents API, from the data repo's URL. */
const projectPath = (projectId: string) =>
  `contents/projects/${encodeURIComponent(projectId)}.json`;

/** The data repo's URL in GitHub's API. */
const repoUrl = ({ owner, name }: Connection) =>
  `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;

/** A ky instance on the data repo's API URL, authenticated with the connection's token. */
const createClient = (connection: Connection, fetch: Options["fetch"]) =>
  ky.create({
    baseUrl: `${repoUrl(connection)}/`,
    // The browser's HTTP cache could hide a write that just happened.
    cache: "no-store",
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${connection.token}`,
      "x-github-api-version": "2022-11-28",
    },
    fetch,
  });

const connectionSchema = z.object({ token: z.string(), owner: z.string(), name: z.string() });

/**
 * This device's connection, from local storage: `undefined` when none is stored or it can't be
 * read. Called once at startup, before the storage module is built.
 */
export function readDeviceConnection(localStorage: LocalStorage = globalThis.localStorage) {
  const stored = Result.fromThrowable(
    () => {
      const raw = localStorage.getItem(CONNECTION_KEY);
      return raw === null ? undefined : connectionSchema.parse(JSON.parse(raw));
    },
    (cause) => cause,
  )();
  if (stored.isErr()) {
    logger.warn("Ignored the connection in local storage: it can't be read.", {
      error: stored.error,
    });
    return undefined;
  }
  return stored.value;
}

const storeConnection = (localStorage: LocalStorage, connection: Connection) =>
  Result.fromThrowable(
    () => localStorage.setItem(CONNECTION_KEY, JSON.stringify(connection)),
    (cause) => cause,
  )();

const removeConnection = (localStorage: LocalStorage) =>
  Result.fromThrowable(
    () => localStorage.removeItem(CONNECTION_KEY),
    (cause) => cause,
  )();

/** The error value for a request ky rejected. `NOT_FOUND` is for the caller to name. */
function requestFailure(cause: unknown) {
  if (isHTTPError(cause)) {
    const { status, headers } = cause.response;
    if (status === 401) {
      return errorWithCause("TOKEN_REJECTED", cause);
    }
    if (status === 404) {
      return errorWithCause("NOT_FOUND", cause);
    }
    // GitHub's primary limit says it has none left, its secondary limit says when to retry.
    const limited =
      headers.get("x-ratelimit-remaining") === "0" || headers.get("retry-after") !== null;
    if (status === 429 || (status === 403 && limited)) {
      return errorWithCause("RATE_LIMITED", cause);
    }
    return errorWithCause("UNEXPECTED_ERROR", cause);
  }
  if (isNetworkError(cause) || isTimeoutError(cause)) {
    return errorWithCause("NETWORK_ERROR", cause);
  }
  return errorWithCause("UNEXPECTED_ERROR", cause);
}

const emptyLibrary = (): Library => ({ projects: [], unreadableFiles: [] });

const listingSchema = z.array(z.object({ type: z.string(), name: z.string() }));

const fileSchema = z.object({
  sha: z.string(),
  encoding: z.literal("base64"),
  content: z.string(),
});

/** The part of a write's response the module keeps: the file's new sha. */
const writeSchema = z.object({ content: z.object({ sha: z.string() }) });

/** A file's content for the Contents API: its UTF-8 bytes in base64. */
const encodeFileContent = (text: string) =>
  btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(""));

/** The file's content: base64 (GitHub wraps it in lines) decoded as UTF-8, then JSON. */
const decodeFileContent = Result.fromThrowable(
  (base64: string): unknown => {
    const bytes = Uint8Array.from(atob(base64.replaceAll("\n", "")), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  },
  (cause) => cause,
);
