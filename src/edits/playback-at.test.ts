import { describe, expect, it } from "vitest";
import type { Edit } from "#src/edits/edit";
import { playbackAt } from "#src/edits/playback-at";

const cut = (startMs: number, endMs: number): Edit => ({ kind: "cut", startMs, endMs });

describe("playbackAt", () => {
  it("does nothing for a Project with no Edits", () => {
    expect(playbackAt([], 15_000)).toEqual({ skipToMs: undefined, nextBoundaryMs: undefined });
  });

  it("skips to the end of the Cut the time is in", () => {
    expect(playbackAt([cut(10_000, 20_000)], 15_000).skipToMs).toBe(20_000);
  });

  it("aims at the start of the next Cut when the time is outside every Cut", () => {
    expect(playbackAt([cut(10_000, 20_000)], 5_000)).toEqual({
      skipToMs: undefined,
      nextBoundaryMs: 10_000,
    });
  });

  it("has no next boundary after the last Cut", () => {
    expect(playbackAt([cut(10_000, 20_000)], 25_000)).toEqual({
      skipToMs: undefined,
      nextBoundaryMs: undefined,
    });
  });

  it("skips a Cut at the very start of the Source video", () => {
    expect(playbackAt([cut(0, 42_000)], 0).skipToMs).toBe(42_000);
  });

  it("skips to the Cut's end even when it runs past the end of the video", () => {
    // The Source video is 600 s long: the caller clamps to the duration.
    expect(playbackAt([cut(590_000, 700_000)], 595_000).skipToMs).toBe(700_000);
  });

  describe("on a boundary", () => {
    it("skips at a Cut's start", () => {
      expect(playbackAt([cut(10_000, 20_000)], 10_000).skipToMs).toBe(20_000);
    });

    it("plays at a Cut's end", () => {
      expect(playbackAt([cut(10_000, 20_000)], 20_000).skipToMs).toBeUndefined();
    });

    it("plays just before a Cut's start, and aims at it", () => {
      expect(playbackAt([cut(10_000, 20_000)], 9_999)).toEqual({
        skipToMs: undefined,
        nextBoundaryMs: 10_000,
      });
    });
  });

  describe("Cuts that meet", () => {
    it("skips touching Cuts in one seek", () => {
      expect(playbackAt([cut(10_000, 20_000), cut(20_000, 30_000)], 15_000).skipToMs).toBe(30_000);
    });

    it("skips overlapping Cuts in one seek", () => {
      expect(playbackAt([cut(10_000, 25_000), cut(20_000, 30_000)], 15_000).skipToMs).toBe(30_000);
    });

    it("skips a Cut nested in another to the outer Cut's end", () => {
      expect(playbackAt([cut(10_000, 30_000), cut(15_000, 20_000)], 17_000).skipToMs).toBe(30_000);
    });

    it("skips a chain of Cuts, given in any order", () => {
      const edits = [cut(40_000, 50_000), cut(25_000, 40_000), cut(10_000, 30_000)];

      expect(playbackAt(edits, 12_000).skipToMs).toBe(50_000);
    });

    it("aims at the start of the merged Cut, not a later piece of it", () => {
      expect(playbackAt([cut(20_000, 30_000), cut(10_000, 25_000)], 5_000).nextBoundaryMs).toBe(
        10_000,
      );
    });
  });

  it("aims past the Cut it skips, at the next separate Cut", () => {
    expect(playbackAt([cut(60_000, 70_000), cut(10_000, 20_000)], 15_000)).toEqual({
      skipToMs: 20_000,
      nextBoundaryMs: 60_000,
    });
  });

  it("ignores Volume changes", () => {
    const edits: Edit[] = [
      { kind: "volume-change", startMs: 0, endMs: 30_000, level: 0, fadeMs: 1_000 },
      cut(40_000, 50_000),
    ];

    expect(playbackAt(edits, 10_000)).toEqual({ skipToMs: undefined, nextBoundaryMs: 40_000 });
  });
});
