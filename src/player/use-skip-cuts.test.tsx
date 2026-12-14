import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Edit } from "#src/edits/edit";
import { useSkipCuts } from "#src/player/use-skip-cuts";
import { createFakeYouTube } from "#src/youtube/youtube.fake";

/** Mounts a fake Embedded player 10 minutes long, and follows it with `edits`. */
async function follow(edits: Edit[]) {
  const youtube = createFakeYouTube();
  const handle = (
    await youtube.mountPlayer(document.createElement("div"), "bn9F19Hi1Lk")
  )._unsafeUnwrap();
  const player = youtube.playerOf("bn9F19Hi1Lk");
  if (player === undefined) {
    throw new Error("The player wasn't mounted.");
  }
  player.setDurationMs(600_000);
  const hook = renderHook((props) => useSkipCuts(handle, props.edits), {
    initialProps: { edits },
  });
  return { player, handle, hook };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useSkipCuts", () => {
  it("cues past a Cut at the start before the user presses play", async () => {
    const { player, handle } = await follow([{ kind: "cut", startMs: 0, endMs: 42_000 }]);

    expect(player.seeks()).toEqual([42_000]);
    expect(handle.getCurrentTimeMs()).toBe(42_000);
  });

  it("does nothing while the time is outside every Cut", async () => {
    const { player } = await follow([{ kind: "cut", startMs: 60_000, endMs: 70_000 }]);

    player.play();
    vi.advanceTimersByTime(30_000);

    expect(player.seeks()).toEqual([]);
  });

  it("skips a Cut as playback reaches it, right on its start", async () => {
    const { player, handle } = await follow([{ kind: "cut", startMs: 10_100, endMs: 20_000 }]);

    player.play();
    // Polling every 250 ms alone would only notice at 10 250 ms.
    vi.advanceTimersByTime(10_100);

    expect(player.seeks()).toEqual([20_000]);
    expect(handle.getCurrentTimeMs()).toBe(20_000);
  });

  it("skips every Cut playback reaches", async () => {
    const { player } = await follow([
      { kind: "cut", startMs: 10_000, endMs: 20_000 },
      { kind: "cut", startMs: 30_000, endMs: 40_000 },
    ]);

    player.play();
    vi.advanceTimersByTime(25_000);

    expect(player.seeks()).toEqual([20_000, 40_000]);
  });

  it("skips touching Cuts in one seek", async () => {
    const { player } = await follow([
      { kind: "cut", startMs: 10_000, endMs: 20_000 },
      { kind: "cut", startMs: 20_000, endMs: 30_000 },
    ]);

    player.play();
    vi.advanceTimersByTime(15_000);

    expect(player.seeks()).toEqual([30_000]);
  });

  it("skips a Cut the user scrubs into while playing", async () => {
    const { player } = await follow([{ kind: "cut", startMs: 300_000, endMs: 360_000 }]);
    player.play();

    player.setCurrentTimeMs(310_000);
    vi.advanceTimersByTime(250);

    expect(player.seeks()).toEqual([360_000]);
  });

  it("doesn't follow a paused player, and checks as soon as it plays again", async () => {
    const { player } = await follow([{ kind: "cut", startMs: 300_000, endMs: 360_000 }]);
    player.play();
    player.pause();

    player.setCurrentTimeMs(310_000);
    vi.advanceTimersByTime(5_000);
    expect(player.seeks()).toEqual([]);

    player.play();
    expect(player.seeks()).toEqual([360_000]);
  });

  it("seeks to the end of the video for a Cut that runs past it", async () => {
    const { player } = await follow([{ kind: "cut", startMs: 590_000, endMs: 700_000 }]);
    player.setCurrentTimeMs(589_000);

    player.play();
    vi.advanceTimersByTime(1_000);

    expect(player.seeks()).toEqual([600_000]);
  });

  it("seeks to the end only once, even if YouTube lands a little short of it", async () => {
    const { player } = await follow([{ kind: "cut", startMs: 590_000, endMs: 700_000 }]);
    player.setCurrentTimeMs(589_000);
    player.play();
    vi.advanceTimersByTime(1_000);

    player.setCurrentTimeMs(599_990);
    vi.advanceTimersByTime(1_000);

    expect(player.seeks()).toEqual([600_000]);
  });

  it("keeps skipping, with the new Edits, when the Edits change during playback", async () => {
    const { player, hook } = await follow([{ kind: "cut", startMs: 10_000, endMs: 20_000 }]);
    player.play();

    hook.rerender({ edits: [{ kind: "cut", startMs: 5_000, endMs: 8_000 }] });
    vi.advanceTimersByTime(6_000);

    expect(player.seeks()).toEqual([8_000]);
  });

  it("stops following once the video has ended", async () => {
    const { player } = await follow([{ kind: "cut", startMs: 300_000, endMs: 360_000 }]);
    player.play();
    player.end();

    player.setCurrentTimeMs(310_000);
    vi.advanceTimersByTime(5_000);

    expect(player.seeks()).toEqual([]);
  });

  it("stops following when unmounted", async () => {
    const { player, hook } = await follow([{ kind: "cut", startMs: 10_000, endMs: 20_000 }]);
    player.play();

    hook.unmount();
    vi.advanceTimersByTime(15_000);

    expect(player.seeks()).toEqual([]);
  });

  it("follows nothing while there is no player", () => {
    renderHook(() => useSkipCuts(undefined, [{ kind: "cut", startMs: 0, endMs: 42_000 }]));

    expect(vi.getTimerCount()).toBe(0);
  });
});
