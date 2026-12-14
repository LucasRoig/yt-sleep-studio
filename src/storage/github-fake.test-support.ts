import { CONNECTION_KEY } from "./github-storage";
import type { Connection } from "./storage";

/**
 * An in-memory stand-in for the parts of GitHub's REST API the storage module calls: the repo
 * check, the `projects/` listing, file reads and file creation. Its `fetch` is handed to the storage module in
 * place of the browser's, so ky runs for real. Its `localStorage` stands in for this device's,
 * holding the connection to the fake unless `connected` is false. Build a fresh one per test.
 */
export function createGitHubFake({
  token = "test-token",
  owner = "owner",
  name = "data-repo",
  connected = true,
}: Partial<Connection> & { connected?: boolean } = {}) {
  /** File contents keyed by path in the data repo, such as `projects/<project-id>.json`. */
  const files = new Map<string, { text: string; sha: string }>();
  /** Scripted failures keyed by request path, such as `/repos/owner/data-repo/contents/projects`. */
  const failures = new Map<string, { status: number; headers?: Record<string, string> }>();
  /** Every request received, in order. */
  const requests: { method: string; path: string }[] = [];
  /** Every commit made by a write, in order. */
  const commits: { path: string; message: string }[] = [];
  const repoPath = `/repos/${owner}/${name}`;
  const contentsPath = `${repoPath}/contents/`;
  let offline = false;

  async function fetch(input: Request) {
    requests.push({ method: input.method, path: new URL(input.url).pathname });
    if (offline) {
      throw new TypeError("Failed to fetch");
    }
    // The browser's HTTP cache could hide a write that just happened, so every read skips it.
    if (input.cache !== "no-store") {
      return json({ message: "The fake only answers requests made with cache: no-store" }, 400);
    }
    const { pathname } = new URL(input.url);
    const failure = failures.get(pathname);
    if (failure !== undefined) {
      return json({ message: "Scripted failure" }, failure.status, failure.headers);
    }
    if (input.headers.get("authorization") !== `Bearer ${token}`) {
      return json({ message: "Bad credentials" }, 401);
    }
    if (input.method === "PUT" && pathname.startsWith(contentsPath)) {
      return putFile(decodeURIComponent(pathname.slice(contentsPath.length)), await input.json());
    }
    if (input.method !== "GET") {
      return json({ message: "Not Found" }, 404);
    }
    if (pathname === repoPath) {
      return json({ full_name: `${owner}/${name}`, private: true });
    }
    if (!pathname.startsWith(contentsPath)) {
      return json({ message: "Not Found" }, 404);
    }
    const path = decodeURIComponent(pathname.slice(contentsPath.length));
    const file = files.get(path);
    if (file !== undefined) {
      return json({
        type: "file",
        name: path.split("/").at(-1),
        path,
        sha: file.sha,
        encoding: "base64",
        content: toGitHubBase64(file.text),
      });
    }
    const entries = [...files.entries()].filter(([filePath]) => filePath.startsWith(`${path}/`));
    if (entries.length === 0) {
      return json({ message: "Not Found" }, 404);
    }
    return json(
      entries.map(([filePath, { sha }]) => ({
        type: "file",
        name: filePath.slice(path.length + 1),
        path: filePath,
        sha,
      })),
    );
  }

  /** The Contents API's "create or update a file". Only creation for now: an update needs `sha`. */
  function putFile(path: string, body: unknown) {
    const { message, content, sha } = body as { message: string; content: string; sha?: string };
    if (sha === undefined && files.has(path)) {
      return json({ message: 'Invalid request. "sha" wasn\'t supplied.' }, 422);
    }
    if (sha !== undefined && files.get(path)?.sha !== sha) {
      return json({ message: `${path} does not match ${sha}` }, 409);
    }
    const bytes = Uint8Array.from(atob(content), (char) => char.charCodeAt(0));
    const newSha = crypto.randomUUID().replaceAll("-", "");
    files.set(path, { text: new TextDecoder().decode(bytes), sha: newSha });
    commits.push({ path, message });
    return json(
      { content: { type: "file", name: path.split("/").at(-1), path, sha: newSha } },
      sha === undefined ? 201 : 200,
    );
  }

  const localStorage = createLocalStorageFake();
  if (connected) {
    localStorage.setItem(CONNECTION_KEY, JSON.stringify({ token, owner, name }));
  }

  return {
    fetch,
    localStorage,
    connection: { token, owner, name },
    requests,
    commits,
    /** A file of the data repo as GitHub holds it, or `undefined` when there is none. */
    readFile: (path: string) => files.get(path),
    /** Puts a file in the data repo: an object is written as JSON, a string as is. */
    seedFile(path: string, content: unknown) {
      const text = typeof content === "string" ? content : JSON.stringify(content, null, 2);
      const sha = crypto.randomUUID().replaceAll("-", "");
      files.set(path, { text, sha });
      return sha;
    },
    /** Makes every later request to `path` (from the API root) answer with `status`. */
    failWith(path: string, status: number, headers?: Record<string, string>) {
      failures.set(path, { status, headers });
    },
    /** Makes every later request fail as the browser's `fetch` does when offline. */
    goOffline() {
      offline = true;
    },
  };
}

/** The browser's local storage, in memory. */
function createLocalStorageFake() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
    removeItem: (key: string) => {
      items.delete(key);
    },
  };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

/** UTF-8 bytes in base64, wrapped at 60 characters like GitHub's Contents API. */
function toGitHubBase64(text: string) {
  const bytes = new TextEncoder().encode(text);
  const base64 = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  return `${base64.match(/.{1,60}/g)?.join("\n") ?? ""}\n`;
}
