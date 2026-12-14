import { describe, expect, it } from "vitest";
import { createGitHubFake } from "#src/storage/github-fake.test-support";
import {
  CONNECTION_KEY,
  createGitHubStorage,
  readDeviceConnection,
} from "#src/storage/github-storage";

/** The storage module as the app builds it: from the connection this device has stored. */
const createStorageOn = (github: ReturnType<typeof createGitHubFake>) =>
  createGitHubStorage({
    connection: readDeviceConnection(github.localStorage),
    localStorage: github.localStorage,
    fetch: github.fetch,
  });

const rainId = "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84";
const rainFile = {
  formatVersion: 1,
  id: rainId,
  title: "Pluie d'été sur la forêt",
  videoId: "dQw4w9WgXcQ",
  edits: [{ kind: "cut", startMs: 0, endMs: 42000 }],
};
const brokenId = "9b2d4e61-0c3a-4f7e-8a15-2d6c9e0f1b37";
const newerId = "5a9c1e7f-2b4d-4f60-8c3a-0e1d7b9f2a46";

describe("connect", () => {
  it("checks the repo with GitHub, then keeps the token and the repo on this device", async () => {
    const github = createGitHubFake({ token: "good-token", connected: false });
    const storage = createStorageOn(github);

    const result = await storage.connect({
      token: "good-token",
      owner: "owner",
      name: "data-repo",
    });

    expect(result.isOk()).toBe(true);
    expect(JSON.parse(github.localStorage.getItem(CONNECTION_KEY) ?? "null")).toEqual({
      token: "good-token",
      owner: "owner",
      name: "data-repo",
    });
    expect(storage.connectedRepo()).toEqual({ owner: "owner", name: "data-repo" });
  });

  it("returns 'token rejected' when GitHub refuses the token, and keeps nothing", async () => {
    const github = createGitHubFake({ token: "good-token", connected: false });
    const storage = createStorageOn(github);

    const result = await storage.connect({ token: "bad-token", owner: "owner", name: "data-repo" });

    expect(result._unsafeUnwrapErr().kind).toBe("TOKEN_REJECTED");
    expect(github.localStorage.getItem(CONNECTION_KEY)).toBeNull();
    expect(storage.connectedRepo()).toBeUndefined();
  });

  it("returns 'repo not found' when GitHub answers 404 for the repo, and keeps nothing", async () => {
    const github = createGitHubFake({ token: "good-token", connected: false });
    const storage = createStorageOn(github);

    const result = await storage.connect({ token: "good-token", owner: "owner", name: "typo" });

    expect(result._unsafeUnwrapErr().kind).toBe("REPO_NOT_FOUND");
    expect(github.localStorage.getItem(CONNECTION_KEY)).toBeNull();
    expect(storage.connectedRepo()).toBeUndefined();
  });
});

describe("disconnect", () => {
  it("forgets the token and the repo on this device", async () => {
    const github = createGitHubFake();
    github.seedFile(`projects/${rainId}.json`, rainFile);
    const storage = createStorageOn(github);

    storage.disconnect();

    expect(github.localStorage.getItem(CONNECTION_KEY)).toBeNull();
    expect(storage.connectedRepo()).toBeUndefined();
    expect((await storage.loadLibrary())._unsafeUnwrapErr().kind).toBe("TOKEN_REJECTED");
  });
});

describe("loadLibrary", () => {
  it("returns an empty Library when the data repo has no projects/ folder", async () => {
    const github = createGitHubFake();
    const storage = createStorageOn(github);

    const library = (await storage.loadLibrary())._unsafeUnwrap();

    expect(library).toEqual({ projects: [], unreadableFiles: [] });
  });

  it("returns the Projects that parse and reports each file that doesn't", async () => {
    const github = createGitHubFake();
    github.seedFile(`projects/${rainId}.json`, rainFile);
    github.seedFile(`projects/${brokenId}.json`, "{ not json");
    github.seedFile(`projects/${newerId}.json`, { ...rainFile, id: newerId, formatVersion: 1000 });
    const storage = createStorageOn(github);

    const library = (await storage.loadLibrary())._unsafeUnwrap();

    expect(library.projects).toEqual([
      {
        id: rainId,
        title: "Pluie d'été sur la forêt",
        videoId: "dQw4w9WgXcQ",
        edits: [{ kind: "cut", startMs: 0, endMs: 42000 }],
      },
    ]);
    expect(library.unreadableFiles).toEqual(
      expect.arrayContaining([
        { projectId: brokenId, error: expect.objectContaining({ kind: "PROJECT_FILE_INVALID" }) },
        {
          projectId: newerId,
          error: expect.objectContaining({ kind: "PROJECT_FILE_FROM_NEWER_APP" }),
        },
      ]),
    );
    expect(library.unreadableFiles).toHaveLength(2);
  });

  it("leaves out a file the listing names but that is gone when read", async () => {
    const github = createGitHubFake();
    github.seedFile(`projects/${rainId}.json`, rainFile);
    github.seedFile(`projects/${newerId}.json`, { ...rainFile, id: newerId, title: "Ocean" });
    github.failWith(`/repos/owner/data-repo/contents/projects/${rainId}.json`, 404);
    const storage = createStorageOn(github);

    const library = (await storage.loadLibrary())._unsafeUnwrap();

    expect(library.projects.map((project) => project.title)).toEqual(["Ocean"]);
    expect(library.unreadableFiles).toEqual([]);
  });
});

describe("loadProject", () => {
  it("returns the Project with the file's sha as its version", async () => {
    const github = createGitHubFake();
    const sha = github.seedFile(`projects/${rainId}.json`, rainFile);
    const storage = createStorageOn(github);

    const loaded = (await storage.loadProject(rainId))._unsafeUnwrap();

    expect(loaded).toEqual({
      project: {
        id: rainId,
        title: "Pluie d'été sur la forêt",
        videoId: "dQw4w9WgXcQ",
        edits: [{ kind: "cut", startMs: 0, endMs: 42000 }],
      },
      version: sha,
    });
  });

  it("returns 'Project not found' for an unknown id", async () => {
    const github = createGitHubFake();
    github.seedFile(`projects/${rainId}.json`, rainFile);
    const storage = createStorageOn(github);

    const result = await storage.loadProject(brokenId);

    expect(result._unsafeUnwrapErr().kind).toBe("PROJECT_NOT_FOUND");
  });
});

describe("failures", () => {
  const projectPath = `/repos/owner/data-repo/contents/projects/${rainId}.json`;

  it.each([
    ["a rejected token", 401, {}, "TOKEN_REJECTED"],
    ["an exhausted rate limit", 403, { "x-ratelimit-remaining": "0" }, "RATE_LIMITED"],
    ["a secondary rate limit", 403, { "retry-after": "60" }, "RATE_LIMITED"],
    ["a refusal for another reason", 403, {}, "UNEXPECTED_ERROR"],
  ])("maps %s to its error value", async (_, status, headers, kind) => {
    const github = createGitHubFake();
    github.seedFile(`projects/${rainId}.json`, rainFile);
    github.failWith(projectPath, status, headers);
    const storage = createStorageOn(github);

    const result = await storage.loadProject(rainId);

    expect(result._unsafeUnwrapErr().kind).toBe(kind);
  });

  it("fails the Library with the error of a file it couldn't read", async () => {
    const github = createGitHubFake();
    github.seedFile(`projects/${rainId}.json`, rainFile);
    github.failWith(projectPath, 401);
    const storage = createStorageOn(github);

    const result = await storage.loadLibrary();

    expect(result._unsafeUnwrapErr().kind).toBe("TOKEN_REJECTED");
  });

  it("returns 'offline' when GitHub can't be reached", async () => {
    const github = createGitHubFake();
    github.seedFile(`projects/${rainId}.json`, rainFile);
    github.goOffline();
    const storage = createStorageOn(github);

    const result = await storage.loadProject(rainId);

    expect(result._unsafeUnwrapErr().kind).toBe("NETWORK_ERROR");
  });

  it("returns 'token rejected' when this device has no connection", async () => {
    const github = createGitHubFake({ connected: false });
    const storage = createStorageOn(github);

    const result = await storage.loadLibrary();

    expect(result._unsafeUnwrapErr().kind).toBe("TOKEN_REJECTED");
  });
});

describe("createProject", () => {
  const newProject = {
    id: rainId,
    title: "Pluie d'été sur la forêt",
    videoId: "dQw4w9WgXcQ",
    edits: [],
  };
  const projectPath = `/repos/owner/data-repo/contents/projects/${rainId}.json`;

  it("writes a new v1 file in one commit and returns its version", async () => {
    const github = createGitHubFake();
    const storage = createStorageOn(github);

    const created = (await storage.createProject(newProject))._unsafeUnwrap();

    const file = github.readFile(`projects/${rainId}.json`);
    expect(file?.text).toBe(`{
  "formatVersion": 1,
  "id": "${rainId}",
  "title": "Pluie d'été sur la forêt",
  "videoId": "dQw4w9WgXcQ",
  "edits": []
}
`);
    expect(created).toEqual({ version: file?.sha });
    expect(github.commits).toEqual([
      { path: `projects/${rainId}.json`, message: `Create "Pluie d'été sur la forêt" (${rainId})` },
    ]);
  });

  it("returns 'token can't write' when GitHub refuses the write, and writes nothing", async () => {
    const github = createGitHubFake();
    github.failWith(projectPath, 403);
    const storage = createStorageOn(github);

    const result = await storage.createProject(newProject);

    expect(result._unsafeUnwrapErr().kind).toBe("TOKEN_CANT_WRITE");
    expect(github.readFile(`projects/${rainId}.json`)).toBeUndefined();
  });

  it("returns 'rate-limited' for a refusal that is a rate limit", async () => {
    const github = createGitHubFake();
    github.failWith(projectPath, 403, { "x-ratelimit-remaining": "0" });
    const storage = createStorageOn(github);

    const result = await storage.createProject(newProject);

    expect(result._unsafeUnwrapErr().kind).toBe("RATE_LIMITED");
  });

  it("never retries the write", async () => {
    const github = createGitHubFake();
    github.failWith(projectPath, 502);
    const storage = createStorageOn(github);

    const result = await storage.createProject(newProject);

    expect(result._unsafeUnwrapErr().kind).toBe("UNEXPECTED_ERROR");
    expect(github.requests.filter((request) => request.method === "PUT")).toHaveLength(1);
  });

  it("refuses a Project with an empty Title, without calling GitHub", async () => {
    const github = createGitHubFake();
    const storage = createStorageOn(github);

    const result = await storage.createProject({ ...newProject, title: "  " });

    expect(result._unsafeUnwrapErr().kind).toBe("PROJECT_INVALID");
    expect(github.requests).toEqual([]);
  });

  it("returns 'token rejected' when this device has no connection", async () => {
    const github = createGitHubFake({ connected: false });
    const storage = createStorageOn(github);

    const result = await storage.createProject(newProject);

    expect(result._unsafeUnwrapErr().kind).toBe("TOKEN_REJECTED");
    expect(github.commits).toEqual([]);
  });
});
