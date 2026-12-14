import { describe, expect, it } from "vitest";
import { createFakeStorage } from "#src/storage/storage.fake";

const rainId = "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84";
const rainFile = {
  formatVersion: 1,
  id: rainId,
  title: "Rain on a tin roof, 10 hours",
  videoId: "dQw4w9WgXcQ",
  edits: [{ kind: "cut", startMs: 0, endMs: 42000 }],
};
const brokenId = "9b2d4e61-0c3a-4f7e-8a15-2d6c9e0f1b37";

describe("loadLibrary", () => {
  it("returns the Projects that parse and reports each file that doesn't", async () => {
    const storage = createFakeStorage({ [rainId]: rainFile, [brokenId]: { title: "no version" } });

    const library = (await storage.loadLibrary())._unsafeUnwrap();

    expect(library.projects).toEqual([
      {
        id: rainId,
        title: "Rain on a tin roof, 10 hours",
        videoId: "dQw4w9WgXcQ",
        edits: [{ kind: "cut", startMs: 0, endMs: 42000 }],
      },
    ]);
    expect(library.unreadableFiles).toEqual([
      { projectId: brokenId, error: expect.objectContaining({ kind: "PROJECT_FILE_INVALID" }) },
    ]);
  });
});

describe("loadProject", () => {
  it("returns the Project with its version", async () => {
    const storage = createFakeStorage({ [rainId]: rainFile });

    const loaded = (await storage.loadProject(rainId))._unsafeUnwrap();

    expect(loaded.project.title).toBe("Rain on a tin roof, 10 hours");
    expect(loaded.version).toEqual(expect.any(String));
  });

  it("returns 'Project not found' for an unknown id", async () => {
    const storage = createFakeStorage({ [rainId]: rainFile });

    const result = await storage.loadProject(brokenId);

    expect(result._unsafeUnwrapErr().kind).toBe("PROJECT_NOT_FOUND");
  });

  it("returns the parse error for a file that doesn't parse", async () => {
    const storage = createFakeStorage({ [brokenId]: { ...rainFile, formatVersion: 1000 } });

    const result = await storage.loadProject(brokenId);

    expect(result._unsafeUnwrapErr().kind).toBe("PROJECT_FILE_FROM_NEWER_APP");
  });
});

describe("failWith", () => {
  it("makes every later call of that function fail with the scripted error", async () => {
    const storage = createFakeStorage({ [rainId]: rainFile });

    storage.failWith("loadLibrary", { kind: "TOKEN_REJECTED" });

    expect((await storage.loadLibrary())._unsafeUnwrapErr().kind).toBe("TOKEN_REJECTED");
    expect((await storage.loadLibrary())._unsafeUnwrapErr().kind).toBe("TOKEN_REJECTED");
    expect((await storage.loadProject(rainId)).isOk()).toBe(true);
  });
});

describe("connect", () => {
  it("connects to the data repo, after which reads succeed", async () => {
    const storage = createFakeStorage({ [rainId]: rainFile }, { connected: false });

    const result = await storage.connect({ token: "any", owner: "me", name: "sleep-data" });

    expect(result.isOk()).toBe(true);
    expect(storage.connectedRepo()).toEqual({ owner: "me", name: "sleep-data" });
    expect((await storage.loadLibrary()).isOk()).toBe(true);
  });

  it("keeps nothing when connect fails", async () => {
    const storage = createFakeStorage({ [rainId]: rainFile }, { connected: false });
    storage.failWith("connect", { kind: "TOKEN_REJECTED" });

    const result = await storage.connect({ token: "bad", owner: "me", name: "sleep-data" });

    expect(result._unsafeUnwrapErr().kind).toBe("TOKEN_REJECTED");
    expect(storage.connectedRepo()).toBeUndefined();
  });
});

describe("disconnect", () => {
  it("forgets the data repo, after which reads answer 'token rejected'", async () => {
    const storage = createFakeStorage({ [rainId]: rainFile });

    storage.disconnect();

    expect(storage.connectedRepo()).toBeUndefined();
    expect((await storage.loadLibrary())._unsafeUnwrapErr().kind).toBe("TOKEN_REJECTED");
  });
});

describe("createProject", () => {
  const newProject = { id: rainId, title: "Rain", videoId: "dQw4w9WgXcQ", edits: [] };

  it("stores the new Project, which then reads back with the version returned", async () => {
    const storage = createFakeStorage({});

    const created = (await storage.createProject(newProject))._unsafeUnwrap();

    expect((await storage.loadProject(rainId))._unsafeUnwrap()).toEqual({
      project: newProject,
      version: created.version,
    });
  });

  it("refuses a Project that wouldn't parse back, and stores nothing", async () => {
    const storage = createFakeStorage({});

    const result = await storage.createProject({ ...newProject, title: "" });

    expect(result._unsafeUnwrapErr().kind).toBe("PROJECT_INVALID");
    expect((await storage.loadLibrary())._unsafeUnwrap().projects).toEqual([]);
  });

  it("stores nothing when the write is scripted to fail", async () => {
    const storage = createFakeStorage({});
    storage.failWith("createProject", { kind: "TOKEN_CANT_WRITE" });

    const result = await storage.createProject(newProject);

    expect(result._unsafeUnwrapErr().kind).toBe("TOKEN_CANT_WRITE");
    expect((await storage.loadLibrary())._unsafeUnwrap().projects).toEqual([]);
  });
});
