import { describe, expect, it } from "vitest";
import type { Edit } from "#src/edits/edit";
import { playbackAt } from "#src/edits/playback-at";

describe("playbackAt", () => {
  it("does nothing for a Project with no Edits", () => {
    expect(playbackAt([], 15_000)).toEqual({
      skipToMs: undefined,
      nextBoundaryMs: undefined,
      level: 1,
    });
  });

  it("skips to the end of the Cut the time is in", () => {
    expect(playbackAt([{ kind: "cut", startMs: 10_000, endMs: 20_000 }], 15_000).skipToMs).toBe(
      20_000,
    );
  });

  it("aims at the start of the next Cut when the time is outside every Cut", () => {
    expect(playbackAt([{ kind: "cut", startMs: 10_000, endMs: 20_000 }], 5_000)).toMatchObject({
      skipToMs: undefined,
      nextBoundaryMs: 10_000,
    });
  });

  it("has no next boundary after the last Cut", () => {
    expect(playbackAt([{ kind: "cut", startMs: 10_000, endMs: 20_000 }], 25_000)).toMatchObject({
      skipToMs: undefined,
      nextBoundaryMs: undefined,
    });
  });

  it("skips a Cut at the very start of the Source video", () => {
    expect(playbackAt([{ kind: "cut", startMs: 0, endMs: 42_000 }], 0).skipToMs).toBe(42_000);
  });

  it("skips to the Cut's end even when it runs past the end of the video", () => {
    // The Source video is 600 s long: the caller clamps to the duration.
    expect(playbackAt([{ kind: "cut", startMs: 590_000, endMs: 700_000 }], 595_000).skipToMs).toBe(
      700_000,
    );
  });

  describe("on a boundary", () => {
    it("skips at a Cut's start", () => {
      expect(playbackAt([{ kind: "cut", startMs: 10_000, endMs: 20_000 }], 10_000).skipToMs).toBe(
        20_000,
      );
    });

    it("plays at a Cut's end", () => {
      expect(
        playbackAt([{ kind: "cut", startMs: 10_000, endMs: 20_000 }], 20_000).skipToMs,
      ).toBeUndefined();
    });

    it("plays just before a Cut's start, and aims at it", () => {
      expect(playbackAt([{ kind: "cut", startMs: 10_000, endMs: 20_000 }], 9_999)).toMatchObject({
        skipToMs: undefined,
        nextBoundaryMs: 10_000,
      });
    });
  });

  describe("Cuts that meet", () => {
    it("skips touching Cuts in one seek", () => {
      expect(
        playbackAt(
          [
            { kind: "cut", startMs: 10_000, endMs: 20_000 },
            { kind: "cut", startMs: 20_000, endMs: 30_000 },
          ],
          15_000,
        ).skipToMs,
      ).toBe(30_000);
    });

    it("skips overlapping Cuts in one seek", () => {
      expect(
        playbackAt(
          [
            { kind: "cut", startMs: 10_000, endMs: 25_000 },
            { kind: "cut", startMs: 20_000, endMs: 30_000 },
          ],
          15_000,
        ).skipToMs,
      ).toBe(30_000);
    });

    it("skips a Cut nested in another to the outer Cut's end", () => {
      expect(
        playbackAt(
          [
            { kind: "cut", startMs: 10_000, endMs: 30_000 },
            { kind: "cut", startMs: 15_000, endMs: 20_000 },
          ],
          17_000,
        ).skipToMs,
      ).toBe(30_000);
    });

    it("skips a chain of Cuts, given in any order", () => {
      const edits: Edit[] = [
        { kind: "cut", startMs: 40_000, endMs: 50_000 },
        { kind: "cut", startMs: 25_000, endMs: 40_000 },
        { kind: "cut", startMs: 10_000, endMs: 30_000 },
      ];

      expect(playbackAt(edits, 12_000).skipToMs).toBe(50_000);
    });

    it("aims at the start of the merged Cut, not a later piece of it", () => {
      expect(
        playbackAt(
          [
            { kind: "cut", startMs: 20_000, endMs: 30_000 },
            { kind: "cut", startMs: 10_000, endMs: 25_000 },
          ],
          5_000,
        ).nextBoundaryMs,
      ).toBe(10_000);
    });
  });

  it("aims past the Cut it skips, at the next separate Cut", () => {
    expect(
      playbackAt(
        [
          { kind: "cut", startMs: 60_000, endMs: 70_000 },
          { kind: "cut", startMs: 10_000, endMs: 20_000 },
        ],
        15_000,
      ),
    ).toMatchObject({
      skipToMs: 20_000,
      nextBoundaryMs: 60_000,
    });
  });

  describe("the level", () => {
    it("is the Volume change's level inside it", () => {
      expect(
        playbackAt([{ kind: "volume-change", startMs: 10_000, endMs: 20_000, level: 0.4 }], 15_000)
          .level,
      ).toBe(0.4);
    });

    it("is 1 outside every Volume change, and on its end", () => {
      const edits: Edit[] = [{ kind: "volume-change", startMs: 10_000, endMs: 20_000, level: 0.4 }];

      expect(playbackAt(edits, 9_999).level).toBe(1);
      expect(playbackAt(edits, 10_000).level).toBe(0.4);
      expect(playbackAt(edits, 20_000).level).toBe(1);
    });

    it("can be 0", () => {
      expect(
        playbackAt([{ kind: "volume-change", startMs: 0, endMs: 20_000, level: 0 }], 5_000).level,
      ).toBe(0);
    });

    it("applies a Volume change at the very start of the video", () => {
      expect(
        playbackAt([{ kind: "volume-change", startMs: 0, endMs: 20_000, level: 0.5 }], 0).level,
      ).toBe(0.5);
    });

    it("applies a Volume change that runs past the end of the video", () => {
      // The Source video is 600 s long.
      expect(
        playbackAt(
          [{ kind: "volume-change", startMs: 590_000, endMs: 700_000, level: 0.5 }],
          599_999,
        ).level,
      ).toBe(0.5);
    });

    it("takes the later Edit in the list where Volume changes overlap", () => {
      const edits: Edit[] = [
        { kind: "volume-change", startMs: 10_000, endMs: 30_000, level: 0.2 },
        { kind: "volume-change", startMs: 20_000, endMs: 40_000, level: 0.8 },
      ];

      expect(playbackAt(edits, 15_000).level).toBe(0.2);
      expect(playbackAt(edits, 25_000).level).toBe(0.8);
      expect(playbackAt(edits, 35_000).level).toBe(0.8);
      expect(playbackAt(edits.toReversed(), 25_000).level).toBe(0.2);
    });

    it("is the level where playback goes on, inside a Cut", () => {
      const edits: Edit[] = [
        { kind: "volume-change", startMs: 0, endMs: 30_000, level: 0.5 },
        { kind: "cut", startMs: 10_000, endMs: 20_000 },
      ];

      expect(playbackAt(edits, 15_000)).toEqual({
        skipToMs: 20_000,
        level: 0.5,
        nextBoundaryMs: 30_000,
      });
    });
  });

  describe("a Fade", () => {
    const fading: Edit[] = [
      { kind: "volume-change", startMs: 10_000, endMs: 30_000, level: 0.2, fadeMs: 4_000 },
    ];

    it("ramps the level down from 1 at the start, inside the range", () => {
      expect(playbackAt(fading, 10_000).level).toBe(1);
      expect(playbackAt(fading, 11_000).level).toBeCloseTo(0.8);
      expect(playbackAt(fading, 12_000).level).toBeCloseTo(0.6);
      expect(playbackAt(fading, 14_000).level).toBe(0.2);
    });

    it("holds the level between the two ramps", () => {
      expect(playbackAt(fading, 20_000).level).toBe(0.2);
      expect(playbackAt(fading, 26_000).level).toBe(0.2);
    });

    it("ramps the level back up to 1 at the end", () => {
      expect(playbackAt(fading, 27_000).level).toBeCloseTo(0.4);
      expect(playbackAt(fading, 29_000).level).toBeCloseTo(0.8);
      expect(playbackAt(fading, 30_000).level).toBe(1);
    });

    it("ramps up from 0 as well as down", () => {
      const edits: Edit[] = [
        { kind: "volume-change", startMs: 0, endMs: 10_000, level: 0, fadeMs: 2_000 },
      ];

      expect(playbackAt(edits, 1_000).level).toBeCloseTo(0.5);
      expect(playbackAt(edits, 5_000).level).toBe(0);
      expect(playbackAt(edits, 9_500).level).toBeCloseTo(0.75);
    });

    it("is clamped to half the range when it is longer", () => {
      const edits: Edit[] = [
        { kind: "volume-change", startMs: 10_000, endMs: 14_000, level: 0, fadeMs: 10_000 },
      ];

      expect(playbackAt(edits, 11_000).level).toBeCloseTo(0.5);
      expect(playbackAt(edits, 12_000).level).toBe(0);
      expect(playbackAt(edits, 13_000).level).toBeCloseTo(0.5);
    });

    it("keeps its shape when a Cut covers part of it", () => {
      const edits: Edit[] = [...fading, { kind: "cut", startMs: 5_000, endMs: 12_000 }];

      expect(playbackAt(edits, 8_000)).toMatchObject({ skipToMs: 12_000 });
      expect(playbackAt(edits, 8_000).level).toBeCloseTo(0.6);
    });
  });

  describe("the next boundary", () => {
    it("is a Volume change's start", () => {
      expect(
        playbackAt([{ kind: "volume-change", startMs: 10_000, endMs: 20_000, level: 0.4 }], 5_000)
          .nextBoundaryMs,
      ).toBe(10_000);
    });

    it("is a Volume change's end, from inside it", () => {
      expect(
        playbackAt([{ kind: "volume-change", startMs: 10_000, endMs: 20_000, level: 0.4 }], 10_000)
          .nextBoundaryMs,
      ).toBe(20_000);
    });

    it("is where a Fade's ramp ends or starts", () => {
      const edits: Edit[] = [
        { kind: "volume-change", startMs: 10_000, endMs: 30_000, level: 0.2, fadeMs: 4_000 },
      ];

      expect(playbackAt(edits, 11_000).nextBoundaryMs).toBe(14_000);
      expect(playbackAt(edits, 14_000).nextBoundaryMs).toBe(26_000);
      expect(playbackAt(edits, 27_000).nextBoundaryMs).toBe(30_000);
    });

    it("is whichever comes first, of a Cut and a Volume change", () => {
      const edits: Edit[] = [
        { kind: "cut", startMs: 15_000, endMs: 18_000 },
        { kind: "volume-change", startMs: 10_000, endMs: 20_000, level: 0.4 },
      ];

      expect(playbackAt(edits, 5_000).nextBoundaryMs).toBe(10_000);
      expect(playbackAt(edits, 12_000).nextBoundaryMs).toBe(15_000);
    });
  });
});
