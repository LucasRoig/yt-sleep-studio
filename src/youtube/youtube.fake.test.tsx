import { describe, expect, it } from "vitest";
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
