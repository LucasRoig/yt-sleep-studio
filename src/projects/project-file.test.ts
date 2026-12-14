import { describe, expect, it } from "vitest";
import { parseProjectFile, serializeProjectFile } from "#src/projects/project-file";

const v1File = {
  formatVersion: 1,
  id: "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84",
  title: "Rain on a tin roof, 10 hours",
  videoId: "dQw4w9WgXcQ",
  edits: [
    { kind: "cut", startMs: 0, endMs: 42000 },
    { kind: "volume-change", startMs: 600000, endMs: 900000, level: 0.4, fadeMs: 5000 },
    { kind: "volume-change", startMs: 900000, endMs: 1200000, level: 0 },
  ],
};

describe("parseProjectFile", () => {
  it("parses a v1 file into a Project", () => {
    const result = parseProjectFile(v1File);

    expect(result._unsafeUnwrap()).toEqual({
      id: "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84",
      title: "Rain on a tin roof, 10 hours",
      videoId: "dQw4w9WgXcQ",
      edits: [
        { kind: "cut", startMs: 0, endMs: 42000 },
        { kind: "volume-change", startMs: 600000, endMs: 900000, level: 0.4, fadeMs: 5000 },
        { kind: "volume-change", startMs: 900000, endMs: 1200000, level: 0 },
      ],
    });
  });

  it.each([
    ["not an object", "rain"],
    ["no formatVersion", { ...v1File, formatVersion: undefined }],
    ["a missing Title", { ...v1File, title: undefined }],
    ["an empty Title", { ...v1File, title: "" }],
    ["a whitespace-only Title", { ...v1File, title: "   " }],
    ["a Title with spaces around it", { ...v1File, title: " Rain " }],
    ["an unknown kind of Edit", { ...v1File, edits: [{ kind: "echo", startMs: 0, endMs: 10 }] }],
    [
      "a time that isn't whole milliseconds",
      { ...v1File, edits: [{ kind: "cut", startMs: 0.5, endMs: 10 }] },
    ],
    [
      "a Cut that ends before it starts",
      { ...v1File, edits: [{ kind: "cut", startMs: 10, endMs: 5 }] },
    ],
    [
      "a level above 1",
      { ...v1File, edits: [{ kind: "volume-change", startMs: 0, endMs: 10, level: 1.5 }] },
    ],
  ])("rejects a file with %s", (_, raw) => {
    expect(parseProjectFile(raw)._unsafeUnwrapErr().kind).toBe("PROJECT_FILE_INVALID");
  });

  it("returns 'file from a newer version of the app' for a higher formatVersion", () => {
    const result = parseProjectFile({ ...v1File, formatVersion: 1000, edits: "anything" });

    expect(result._unsafeUnwrapErr().kind).toBe("PROJECT_FILE_FROM_NEWER_APP");
  });
});

describe("serializeProjectFile", () => {
  it("writes a v1 file pretty-printed with 2 spaces and a trailing newline", () => {
    const result = serializeProjectFile({
      id: "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84",
      title: "Pluie",
      videoId: "dQw4w9WgXcQ",
      edits: [{ kind: "cut", startMs: 0, endMs: 42000 }],
    });

    expect(result._unsafeUnwrap()).toBe(`{
  "formatVersion": 1,
  "id": "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84",
  "title": "Pluie",
  "videoId": "dQw4w9WgXcQ",
  "edits": [
    {
      "kind": "cut",
      "startMs": 0,
      "endMs": 42000
    }
  ]
}
`);
  });

  it.each([
    ["empty", ""],
    ["whitespace only", " \t "],
    ["not trimmed", "Pluie "],
  ])("refuses a Title that is %s", (_, title) => {
    const result = serializeProjectFile({
      id: "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84",
      title,
      videoId: "dQw4w9WgXcQ",
      edits: [],
    });

    expect(result._unsafeUnwrapErr().kind).toBe("PROJECT_INVALID");
  });

  it("refuses a Project that wouldn't parse back", () => {
    const result = serializeProjectFile({
      id: "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84",
      title: "Pluie",
      videoId: "dQw4w9WgXcQ",
      edits: [{ kind: "volume-change", startMs: 0, endMs: 10, level: -1 }],
    });

    expect(result._unsafeUnwrapErr().kind).toBe("PROJECT_INVALID");
  });
});
