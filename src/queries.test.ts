import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { libraryQuery, projectQuery } from "#src/queries";
import { ResultError } from "#src/results/or-throw";
import { createFakeStorage } from "#src/storage/storage.fake";

const rainId = "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84";
const rainFile = {
  formatVersion: 1,
  id: rainId,
  title: "Rain on a tin roof, 10 hours",
  videoId: "dQw4w9WgXcQ",
  edits: [],
};
const brokenId = "9b2d4e61-0c3a-4f7e-8a15-2d6c9e0f1b37";

const newQueryClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("libraryQuery", () => {
  it("reads the Library, unreadable files included", async () => {
    const storage = createFakeStorage({ [rainId]: rainFile, [brokenId]: { title: "no version" } });

    const library = await newQueryClient().query(libraryQuery(storage));

    expect(library.projects.map((project) => project.title)).toEqual([
      "Rain on a tin roof, 10 hours",
    ]);
    expect(library.unreadableFiles.map((file) => file.projectId)).toEqual([brokenId]);
  });

  it("throws a ResultError with the storage module's code", async () => {
    const storage = createFakeStorage({});
    storage.failWith("loadLibrary", { kind: "RATE_LIMITED" });

    await expect(newQueryClient().query(libraryQuery(storage))).rejects.toEqual(
      new ResultError({ kind: "RATE_LIMITED" }),
    );
  });
});

describe("projectQuery", () => {
  it("reads one Project with its version", async () => {
    const storage = createFakeStorage({ [rainId]: rainFile });

    const loaded = await newQueryClient().query(projectQuery(storage, rainId));

    expect(loaded.project.title).toBe("Rain on a tin roof, 10 hours");
    expect(loaded.version).toEqual(expect.any(String));
  });

  it("throws a ResultError for a Project that doesn't exist", async () => {
    const storage = createFakeStorage({});

    const failure = newQueryClient().query(projectQuery(storage, rainId));

    await expect(failure).rejects.toBeInstanceOf(ResultError);
    await expect(failure).rejects.toHaveProperty("kind", "PROJECT_NOT_FOUND");
  });

  it("keeps each Project under its own key", () => {
    const storage = createFakeStorage({});

    expect(projectQuery(storage, "a").queryKey).not.toEqual(projectQuery(storage, "b").queryKey);
  });
});
