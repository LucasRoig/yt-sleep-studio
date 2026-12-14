import { describe, expect, it } from "vitest";
import { createYouTubePlayer } from "#src/youtube/youtube-player";

/**
 * A stand-in for YouTube's oEmbed endpoint: answers `status` with `body`, and records each URL
 * requested.
 */
function createOEmbedFake(status: number, body: unknown = { title: "Rain on a tin roof" }) {
  const urls: URL[] = [];
  return {
    urls,
    fetch: async (input: Request) => {
      urls.push(new URL(input.url));
      return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      });
    },
  };
}

describe("lookUpVideo", () => {
  it("returns the video's title, read from oEmbed", async () => {
    const oEmbed = createOEmbedFake(200, {
      title: "Pluie d'été sur la forêt",
      author_name: "Some channel",
      type: "video",
    });
    const youtube = createYouTubePlayer({ fetch: oEmbed.fetch });

    const video = await youtube.lookUpVideo("dQw4w9WgXcQ");

    expect(video._unsafeUnwrap()).toEqual({ title: "Pluie d'été sur la forêt" });
    expect(oEmbed.urls).toHaveLength(1);
    expect(oEmbed.urls[0]?.origin + (oEmbed.urls[0]?.pathname ?? "")).toBe(
      "https://www.youtube.com/oembed",
    );
    expect(oEmbed.urls[0]?.searchParams.get("url")).toBe(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    );
    expect(oEmbed.urls[0]?.searchParams.get("format")).toBe("json");
  });

  it.each([
    ["doesn't exist", 404, "VIDEO_UNAVAILABLE"],
    ["can't be embedded", 401, "VIDEO_UNAVAILABLE"],
    ["is behind a rate limit", 429, "RATE_LIMITED"],
    ["fails on YouTube's side", 500, "UNEXPECTED_ERROR"],
  ])("returns an error value when the video %s", async (_, status, kind) => {
    const youtube = createYouTubePlayer({ fetch: createOEmbedFake(status).fetch });

    const video = await youtube.lookUpVideo("dQw4w9WgXcQ");

    expect(video._unsafeUnwrapErr().kind).toBe(kind);
  });

  it("asks oEmbed only once, even for a failure that could be retried", async () => {
    const oEmbed = createOEmbedFake(503);
    const youtube = createYouTubePlayer({ fetch: oEmbed.fetch });

    await youtube.lookUpVideo("dQw4w9WgXcQ");

    expect(oEmbed.urls).toHaveLength(1);
  });

  it("returns 'unexpected' for an answer with no title", async () => {
    const youtube = createYouTubePlayer({ fetch: createOEmbedFake(200, { type: "video" }).fetch });

    const video = await youtube.lookUpVideo("dQw4w9WgXcQ");

    expect(video._unsafeUnwrapErr().kind).toBe("UNEXPECTED_ERROR");
  });

  it("returns 'offline' when YouTube can't be reached", async () => {
    const youtube = createYouTubePlayer({
      fetch: async () => {
        throw new TypeError("Failed to fetch");
      },
    });

    const video = await youtube.lookUpVideo("dQw4w9WgXcQ");

    expect(video._unsafeUnwrapErr().kind).toBe("NETWORK_ERROR");
  });
});
