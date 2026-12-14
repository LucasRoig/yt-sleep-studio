import ky, { isHTTPError, isNetworkError, isTimeoutError, type Options } from "ky";
import { ok, Result, ResultAsync } from "neverthrow";
import { match, P } from "ts-pattern";
import { z } from "zod";
import { parseProjectFile } from "#src/projects/project-file";
import { errorWithCause } from "#src/results/error-with-cause";
import { asResult } from "#src/results/merge-result";
import { simpleError } from "#src/results/simple-error";
import type { Library, Storage } from "./storage";

/** What a device needs to reach its data repo: the token, and the repo as `owner/name`. */
export type GitHubConnection = { token: string; owner: string; name: string };

/**
 * The storage module on a GitHub data repo, through GitHub's REST API. Without a connection, every
 * read answers "token rejected", which asks the user to connect this device.
 *
 * `fetch` replaces the browser's, for tests against the in-memory GitHub fake.
 */
export function createGitHubStorage({
  connection,
  fetch,
}: {
  connection: GitHubConnection | undefined;
  fetch?: Options["fetch"];
}) {
  const api =
    connection === undefined
      ? undefined
      : ky.create({
          baseUrl: `https://api.github.com/repos/${encodeURIComponent(connection.owner)}/${encodeURIComponent(connection.name)}/`,
          // The browser's HTTP cache could hide a write that just happened.
          cache: "no-store",
          headers: {
            accept: "application/vnd.github+json",
            authorization: `Bearer ${connection.token}`,
            "x-github-api-version": "2022-11-28",
          },
          fetch,
        });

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

  async function readProjectFile(projectId: string) {
    const file = await get(`contents/projects/${encodeURIComponent(projectId)}.json`, fileSchema);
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
        // A file the listing named, gone by the time it was read.
        .with({ kind: "PROJECT_NOT_FOUND" }, (error) =>
          errorWithCause("UNEXPECTED_ERROR", error.cause),
        )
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
    loadLibrary: () => new ResultAsync(loadLibrary().then(asResult)),
    loadProject: (projectId) => new ResultAsync(readProjectFile(projectId).then(asResult)),
  };
  return storage;
}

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

/** The file's content: base64 (GitHub wraps it in lines) decoded as UTF-8, then JSON. */
const decodeFileContent = Result.fromThrowable(
  (base64: string): unknown => {
    const bytes = Uint8Array.from(atob(base64.replaceAll("\n", "")), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  },
  (cause) => cause,
);
