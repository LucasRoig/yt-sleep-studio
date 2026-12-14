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
