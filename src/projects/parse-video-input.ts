import { ok } from "neverthrow";
import { simpleError } from "#src/results/simple-error";

/** A YouTube video id: 11 characters of letters, digits, `-` and `_`. */
const VIDEO_ID = /^[\w-]{11}$/;

const YOUTUBE_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"];

/** The paths that end with the video id on a YouTube host: `/shorts/<id>`, `/live/<id>`, `/embed/<id>`. */
const ID_IN_PATH = /^\/(?:shorts|live|embed)\/([\w-]{11})\/?$/;

/**
 * Reads a Source video's id from what the user pasted: any common YouTube URL (watch, short link,
 * Shorts, live, embed, on the www, m. and music. hosts) or a bare video id. Other parameters, such
 * as a start time or a playlist, are ignored.
 */
export function parseVideoInput(input: string) {
  const trimmed = input.trim();
  if (VIDEO_ID.test(trimmed)) {
    return ok(trimmed);
  }
  const videoId = videoIdFromUrl(trimmed);
  if (videoId === undefined) {
    return simpleError("VIDEO_INPUT_INVALID");
  }
  return ok(videoId);
}

function videoIdFromUrl(text: string) {
  const url = URL.parse(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  if (url === null) {
    return undefined;
  }
  const host = url.hostname.toLowerCase();
  const candidate =
    host === "youtu.be"
      ? url.pathname.slice(1)
      : YOUTUBE_HOSTS.includes(host)
        ? url.pathname === "/watch"
          ? url.searchParams.get("v")
          : ID_IN_PATH.exec(url.pathname)?.[1]
        : undefined;
  return candidate != null && VIDEO_ID.test(candidate) ? candidate : undefined;
}
