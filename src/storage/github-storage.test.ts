import { describe, expect, it } from "vitest";
import { createGitHubFake } from "#src/storage/github-fake.test-support";
import { createGitHubStorage } from "#src/storage/github-storage";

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

describe("loadLibrary", () => {
  it("returns an empty Library when the data repo has no projects/ folder", async () => {
    const github = createGitHubFake();
    const storage = createGitHubStorage({ connection: github.connection, fetch: github.fetch });

    const library = (await storage.loadLibrary())._unsafeUnwrap();

    expect(library).toEqual({ projects: [], unreadableFiles: [] });
  });

  it("returns the Projects that parse and reports each file that doesn't", async () => {
    const github = createGitHubFake();
    github.seedFile(`projects/${rainId}.json`, rainFile);
    github.seedFile(`projects/${brokenId}.json`, "{ not json");
    github.seedFile(`projects/${newerId}.json`, { ...rainFile, id: newerId, formatVersion: 1000 });
    const storage = createGitHubStorage({ connection: github.connection, fetch: github.fetch });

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
    const storage = createGitHubStorage({ connection: github.connection, fetch: github.fetch });

    const library = (await storage.loadLibrary())._unsafeUnwrap();

    expect(library.projects.map((project) => project.title)).toEqual(["Ocean"]);
    expect(library.unreadableFiles).toEqual([]);
  });
});

describe("loadProject", () => {
  it("returns the Project with the file's sha as its version", async () => {
    const github = createGitHubFake();
    const sha = github.seedFile(`projects/${rainId}.json`, rainFile);
    const storage = createGitHubStorage({ connection: github.connection, fetch: github.fetch });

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
    const storage = createGitHubStorage({ connection: github.connection, fetch: github.fetch });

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
    const storage = createGitHubStorage({ connection: github.connection, fetch: github.fetch });

    const result = await storage.loadProject(rainId);

    expect(result._unsafeUnwrapErr().kind).toBe(kind);
  });

  it("fails the Library with the error of a file it couldn't read", async () => {
    const github = createGitHubFake();
    github.seedFile(`projects/${rainId}.json`, rainFile);
    github.failWith(projectPath, 401);
    const storage = createGitHubStorage({ connection: github.connection, fetch: github.fetch });

    const result = await storage.loadLibrary();

    expect(result._unsafeUnwrapErr().kind).toBe("TOKEN_REJECTED");
  });

  it("returns 'offline' when GitHub can't be reached", async () => {
    const github = createGitHubFake();
    github.seedFile(`projects/${rainId}.json`, rainFile);
    github.goOffline();
    const storage = createGitHubStorage({ connection: github.connection, fetch: github.fetch });

    const result = await storage.loadProject(rainId);

    expect(result._unsafeUnwrapErr().kind).toBe("NETWORK_ERROR");
  });

  it("returns 'token rejected' when this device has no connection", async () => {
    const storage = createGitHubStorage({ connection: undefined });

    const result = await storage.loadLibrary();

    expect(result._unsafeUnwrapErr().kind).toBe("TOKEN_REJECTED");
  });
});
