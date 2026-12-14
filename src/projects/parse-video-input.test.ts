import { describe, expect, it } from "vitest";
import { parseVideoInput } from "#src/projects/parse-video-input";

describe("parseVideoInput", () => {
  it.each([
    ["a bare video id", "dQw4w9WgXcQ"],
    ["a bare id with spaces around it", "  dQw4w9WgXcQ \n"],
    ["a watch URL", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"],
    ["a watch URL with no www", "https://youtube.com/watch?v=dQw4w9WgXcQ"],
    ["a watch URL with no scheme", "www.youtube.com/watch?v=dQw4w9WgXcQ"],
    ["a watch URL over http", "http://www.youtube.com/watch?v=dQw4w9WgXcQ"],
    ["a mobile watch URL", "https://m.youtube.com/watch?v=dQw4w9WgXcQ"],
    ["a YouTube Music URL", "https://music.youtube.com/watch?v=dQw4w9WgXcQ"],
    [
      "a watch URL with extra parameters",
      "https://www.youtube.com/watch?list=PL123&v=dQw4w9WgXcQ&t=42s&si=abc",
    ],
    ["a short link", "https://youtu.be/dQw4w9WgXcQ"],
    ["a short link with a trailing slash", "https://youtu.be/dQw4w9WgXcQ/"],
    ["a short link with parameters", "https://youtu.be/dQw4w9WgXcQ?si=abc&t=10"],
    ["a Shorts URL", "https://www.youtube.com/shorts/dQw4w9WgXcQ"],
    ["a live URL", "https://www.youtube.com/live/dQw4w9WgXcQ?si=abc"],
    ["an embed URL", "https://www.youtube.com/embed/dQw4w9WgXcQ"],
  ])("reads the video id from %s", (_, input) => {
    expect(parseVideoInput(input)._unsafeUnwrap()).toBe("dQw4w9WgXcQ");
  });

  it("keeps the - and _ a video id can hold", () => {
    expect(parseVideoInput("https://youtu.be/a-b_c-d_e-f")._unsafeUnwrap()).toBe("a-b_c-d_e-f");
  });

  it.each([
    ["an empty input", ""],
    ["only spaces", "   "],
    ["an id that is too short", "dQw4w9WgXc"],
    ["an id that is too long", "dQw4w9WgXcQQ"],
    ["an id with a character YouTube doesn't use", "dQw4w9WgX!Q"],
    ["another site", "https://vimeo.com/watch?v=dQw4w9WgXcQ"],
    ["a look-alike host", "https://youtube.com.example.org/watch?v=dQw4w9WgXcQ"],
    ["a watch URL with no v parameter", "https://www.youtube.com/watch?list=PL123"],
    ["a watch URL with a bad id", "https://www.youtube.com/watch?v=short"],
    ["a channel URL", "https://www.youtube.com/@somechannel"],
    ["a short link with no id", "https://youtu.be/"],
    ["a playlist URL", "https://www.youtube.com/playlist?list=PL123"],
    ["a Shorts URL with extra path", "https://www.youtube.com/shorts/dQw4w9WgXcQ/more"],
  ])("rejects %s", (_, input) => {
    expect(parseVideoInput(input)._unsafeUnwrapErr().kind).toBe("VIDEO_INPUT_INVALID");
  });
});
