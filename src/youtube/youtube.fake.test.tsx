import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeYouTube } from "#src/youtube/youtube.fake";

describe("lookUpVideo", () => {
  it("returns the title of a video the fake holds", async () => {
    const youtube = createFakeYouTube({ dQw4w9WgXcQ: "Rain on a tin roof" });

    const video = await youtube.lookUpVideo("dQw4w9WgXcQ");

    expect(video._unsafeUnwrap()).toEqual({ title: "Rain on a tin roof" });
  });

  it("returns 'video unavailable' for a video it doesn't hold", async () => {
    const youtube = createFakeYouTube({});

    const video = await youtube.lookUpVideo("dQw4w9WgXcQ");

    expect(video._unsafeUnwrapErr().kind).toBe("VIDEO_UNAVAILABLE");
  });
});

describe("failWith", () => {
  it("makes every later lookup fail with the scripted error, until cleared", async () => {
    const youtube = createFakeYouTube({ dQw4w9WgXcQ: "Rain on a tin roof" });

    youtube.failWith("lookUpVideo", { kind: "NETWORK_ERROR" });

    expect((await youtube.lookUpVideo("dQw4w9WgXcQ"))._unsafeUnwrapErr().kind).toBe(
      "NETWORK_ERROR",
    );
    youtube.failWith("lookUpVideo", undefined);
    expect((await youtube.lookUpVideo("dQw4w9WgXcQ")).isOk()).toBe(true);
  });
});

describe("mountPlayer", () => {
  it("appends a placeholder for the video, removed by destroy()", async () => {
    const youtube = createFakeYouTube();
    const element = document.createElement("div");

    const player = (await youtube.mountPlayer(element, "dQw4w9WgXcQ"))._unsafeUnwrap();

    const placeholder = element.querySelector('[role="region"][aria-label="Embedded player"]');
    expect(placeholder?.getAttribute("data-video-id")).toBe("dQw4w9WgXcQ");
    expect(youtube.mountedPlayers()).toEqual(["dQw4w9WgXcQ"]);
    player.destroy();
    expect(element.childElementCount).toBe(0);
    expect(youtube.mountedPlayers()).toEqual([]);
  });

  it("fails with the scripted error", async () => {
    const youtube = createFakeYouTube();
    youtube.failWith("mountPlayer", { kind: "NETWORK_ERROR" });

    const player = await youtube.mountPlayer(document.createElement("div"), "dQw4w9WgXcQ");

    expect(player._unsafeUnwrapErr().kind).toBe("NETWORK_ERROR");
    expect(youtube.mountedPlayers()).toEqual([]);
  });
});

describe("the fake Embedded player", () => {
  async function mount() {
    const youtube = createFakeYouTube();
    const handle = (
      await youtube.mountPlayer(document.createElement("div"), "dQw4w9WgXcQ")
    )._unsafeUnwrap();
    const player = youtube.playerOf("dQw4w9WgXcQ");
    if (player === undefined) {
      throw new Error("The player wasn't mounted.");
    }
    return { youtube, handle, player };
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("gives tests the controls of the handle it returned", async () => {
    const { handle, player } = await mount();

    player.setCurrentTimeMs(12_000);

    expect(handle.getCurrentTimeMs()).toBe(12_000);
  });

  it("moves its time on only while playing", async () => {
    const { handle, player } = await mount();

    vi.advanceTimersByTime(1_000);
    expect(handle.getCurrentTimeMs()).toBe(0);
    player.play();
    vi.advanceTimersByTime(1_500);
    expect(handle.getCurrentTimeMs()).toBe(1_500);
    player.pause();
    vi.advanceTimersByTime(1_000);
    expect(handle.getCurrentTimeMs()).toBe(1_500);
  });

  it("stops at the end of the video", async () => {
    const { handle, player } = await mount();
    player.setDurationMs(2_000);

    player.play();
    vi.advanceTimersByTime(5_000);

    expect(handle.getCurrentTimeMs()).toBe(2_000);
    expect(handle.getDurationMs()).toBe(2_000);
  });

  it("tells listeners each change of state, until they stop", async () => {
    const { handle, player } = await mount();
    const states: string[] = [];
    const stop = handle.onStateChange((state) => states.push(state));

    player.play();
    player.pause();
    player.end();
    stop();
    player.play();

    expect(states).toEqual(["playing", "paused", "ended"]);
  });

  it("records each seek, and keeps playing from where it moved to", async () => {
    const { handle, player } = await mount();
    player.play();

    handle.seekToMs(30_000);
    vi.advanceTimersByTime(1_000);

    expect(player.seeks()).toEqual([30_000]);
    expect(handle.getCurrentTimeMs()).toBe(31_000);
  });

  it("starts at full volume, and holds what the app sets", async () => {
    const { handle, player } = await mount();
    expect(handle.getVolume()).toBe(100);

    handle.setVolume(40);

    expect(handle.getVolume()).toBe(40);
    expect(player.volume()).toBe(40);
  });

  it("lets the user move the volume slider", async () => {
    const { handle, player } = await mount();

    player.setUserVolume(70);

    expect(handle.getVolume()).toBe(70);
  });

  it("reads 0 and ignores seeks and volumes once destroyed", async () => {
    const { youtube, handle, player } = await mount();
    player.setCurrentTimeMs(12_000);

    handle.destroy();
    handle.seekToMs(30_000);
    handle.setVolume(40);

    expect(handle.getCurrentTimeMs()).toBe(0);
    expect(player.seeks()).toEqual([]);
    expect(player.volume()).toBe(100);
    expect(youtube.playerOf("dQw4w9WgXcQ")).toBeUndefined();
  });
});
