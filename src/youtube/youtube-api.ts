/// <reference types="youtube" />
import { getLogger } from "@logtape/logtape";
import ky, { isHTTPError, isNetworkError, isTimeoutError, type Options } from "ky";
import { ok, ResultAsync } from "neverthrow";
import { z } from "zod";
import { errorWithCause } from "#src/results/error-with-cause";
import { asResult } from "#src/results/merge-result";
import type { YouTube } from "./youtube";

declare global {
  interface Window {
    /** Called by YouTube's IFrame Player API once it has loaded. */
    onYouTubeIframeAPIReady?: () => void;
  }
}

const logger = getLogger(["app", "youtube"]);

/** How long the IFrame Player API may take to load before the module gives up. */
const apiLoadTimeoutMs = 10_000;

/**
 * The YouTube module on YouTube itself. A video is looked up through the oEmbed endpoint, which
 * needs no API key and answers any origin. The Embedded player comes from YouTube's IFrame Player
 * API, loaded on the first `mountPlayer`.
 *
 * `fetch` replaces the browser's, for tests.
 */
export function createYouTubeApi({ fetch }: { fetch?: Options["fetch"] } = {}) {
  async function lookUpVideo(videoId: string) {
    const response = await ResultAsync.fromPromise(
      ky
        .get("https://www.youtube.com/oembed", {
          searchParams: { url: `https://www.youtube.com/watch?v=${videoId}`, format: "json" },
          // The user is waiting on the form: an unreachable YouTube lets them type the Title.
          retry: 0,
          fetch,
        })
        .json(oEmbedSchema),
      (cause) => cause,
    );
    if (response.isErr()) {
      return lookupFailure(response.error);
    }
    return ok({ title: response.value.title });
  }

  /** The API loading, shared by every mount. Forgotten when it fails, so a later mount retries. */
  let apiLoading: Promise<typeof YT> | undefined;

  function loadApi() {
    apiLoading ??= loadIframeApi().catch((cause: unknown) => {
      apiLoading = undefined;
      throw cause;
    });
    return ResultAsync.fromPromise(apiLoading, (cause) => ({
      kind: "NETWORK_ERROR" as const,
      cause,
    }));
  }

  function mountPlayer(element: HTMLElement, videoId: string) {
    return loadApi().andThen((api) => {
      // YouTube replaces the element it is given with its iframe: a wrapper of our own holds it, so
      // the caller's element is never replaced.
      const wrapper = document.createElement("div");
      wrapper.style.width = "100%";
      wrapper.style.height = "100%";
      const target = document.createElement("div");
      wrapper.append(target);
      element.append(wrapper);
      try {
        const player = new api.Player(target, {
          videoId,
          width: "100%",
          height: "100%",
          playerVars: { autoplay: 0, playsinline: 1 },
          events: {
            onError: (event) =>
              logger.warning("YouTube can't play video {videoId}: error {code}.", {
                videoId,
                code: event.data,
              }),
          },
        });
        return ok({
          destroy() {
            player.destroy();
            wrapper.remove();
          },
        });
      } catch (cause) {
        wrapper.remove();
        return errorWithCause("UNEXPECTED_ERROR", cause);
      }
    });
  }

  const youtube: YouTube = {
    lookUpVideo: (videoId) => new ResultAsync(lookUpVideo(videoId).then(asResult)),
    mountPlayer: (element, videoId) => mountPlayer(element, videoId),
  };
  return youtube;
}

/** The part of oEmbed's answer the module reads. */
const oEmbedSchema = z.object({ title: z.string() });

/** oEmbed answers 404 for a video that doesn't exist, 401 for one that can't be embedded. */
function lookupFailure(cause: unknown) {
  if (isHTTPError(cause)) {
    const { status } = cause.response;
    if (status === 401 || status === 404) {
      return errorWithCause("VIDEO_UNAVAILABLE", cause);
    }
    if (status === 429) {
      return errorWithCause("RATE_LIMITED", cause);
    }
    return errorWithCause("UNEXPECTED_ERROR", cause);
  }
  if (isNetworkError(cause) || isTimeoutError(cause)) {
    return errorWithCause("NETWORK_ERROR", cause);
  }
  return errorWithCause("UNEXPECTED_ERROR", cause);
}

/**
 * Loads YouTube's IFrame Player API by injecting its script, unless it is already there. Rejects
 * if the script fails to load (offline, an ad blocker) or the API isn't ready in time.
 */
function loadIframeApi() {
  return new Promise<typeof YT>((resolve, reject) => {
    if (window.YT?.Player !== undefined) {
      resolve(window.YT);
      return;
    }
    const timeout = setTimeout(
      () => reject(new Error(`The IFrame Player API didn't load within ${apiLoadTimeoutMs} ms.`)),
      apiLoadTimeoutMs,
    );
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      clearTimeout(timeout);
      resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.addEventListener("error", (event) => {
      clearTimeout(timeout);
      script.remove();
      reject(new Error("The IFrame Player API's script failed to load.", { cause: event }));
    });
    document.head.append(script);
  });
}
