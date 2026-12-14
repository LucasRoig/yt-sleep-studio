import { getLogger } from "@logtape/logtape";
import ky, { isHTTPError, isNetworkError, isTimeoutError, type Options } from "ky";
import { ok, Result, ResultAsync } from "neverthrow";
import { match } from "ts-pattern";
import { z } from "zod";
import { errorWithCause } from "#src/results/error-with-cause";
import { asResult } from "#src/results/merge-result";
import type { EmbeddedPlayerHandle, EmbeddedPlayerState, YouTube } from "./youtube";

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
 * How long a mounted player may take to be ready. A player never ready would play with no Edit
 * applied, so the module gives up and says so.
 */
const playerReadyTimeoutMs = 15_000;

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

  async function mountPlayer(element: HTMLElement, videoId: string) {
    apiLoading ??= loadIframeApi().catch((cause: unknown) => {
      apiLoading = undefined;
      throw cause;
    });
    const api = await ResultAsync.fromPromise(apiLoading, (cause) => cause);
    if (api.isErr()) {
      return errorWithCause("NETWORK_ERROR", api.error);
    }
    // YouTube replaces the element it is given with its iframe: a wrapper of our own holds it, so
    // the caller's element is never replaced.
    const wrapper = document.createElement("div");
    wrapper.style.width = "100%";
    wrapper.style.height = "100%";
    const target = document.createElement("div");
    wrapper.append(target);
    element.append(wrapper);
    const listeners = new Set<(state: EmbeddedPlayerState) => void>();
    let markReady = () => {};
    const ready = new Promise<void>((resolve) => {
      markReady = resolve;
    });
    const player = createPlayer(api.value, target, videoId, {
      onReady: () => markReady(),
      onStateChange: (code) => {
        const state = stateOf(api.value, code);
        if (state !== undefined) {
          for (const listener of listeners) {
            listener(state);
          }
        }
      },
    });
    if (player.isErr()) {
      wrapper.remove();
      return errorWithCause("UNEXPECTED_ERROR", player.error);
    }
    const yt = player.value;
    if (!(await readyInTime(ready))) {
      yt.destroy();
      wrapper.remove();
      return errorWithCause(
        "NETWORK_ERROR",
        new Error(`The Embedded player wasn't ready within ${playerReadyTimeoutMs} ms.`),
      );
    }
    let destroyed = false;
    const handle: EmbeddedPlayerHandle = {
      getCurrentTimeMs: () => (destroyed ? 0 : Math.round(yt.getCurrentTime() * 1000)),
      getDurationMs: () => (destroyed ? 0 : Math.round(yt.getDuration() * 1000)),
      seekToMs(ms) {
        if (destroyed) {
          return;
        }
        const state = yt.getPlayerState();
        // `seekTo` would start a player that hasn't started: cueing moves it and keeps it still.
        if (state === api.value.PlayerState.UNSTARTED || state === api.value.PlayerState.CUED) {
          yt.cueVideoById({ videoId, startSeconds: ms / 1000 });
        } else {
          yt.seekTo(ms / 1000, true);
        }
      },
      getVolume: () => (destroyed ? 0 : yt.getVolume()),
      setVolume(volume) {
        if (!destroyed) {
          yt.setVolume(volume);
        }
      },
      onStateChange(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      destroy() {
        if (!destroyed) {
          destroyed = true;
          listeners.clear();
          yt.destroy();
          wrapper.remove();
        }
      },
    };
    return ok(handle);
  }

  const youtube: YouTube = {
    lookUpVideo: (videoId) => new ResultAsync(lookUpVideo(videoId).then(asResult)),
    mountPlayer: (element, videoId) =>
      new ResultAsync(mountPlayer(element, videoId).then(asResult)),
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
 * YouTube's player for a video, in place of `target`: its own controls, no autoplay, inline on
 * phones. A video YouTube can't play (errors 100, 101, 150) shows YouTube's own message, and is
 * only logged here.
 */
const createPlayer = Result.fromThrowable(
  (
    api: typeof YT,
    target: HTMLElement,
    videoId: string,
    events: { onReady: () => void; onStateChange: (code: YT.PlayerState) => void },
  ) =>
    new api.Player(target, {
      videoId,
      width: "100%",
      height: "100%",
      playerVars: { autoplay: 0, playsinline: 1 },
      events: {
        onReady: events.onReady,
        onStateChange: (event) => events.onStateChange(event.data),
        onError: (event) =>
          logger.warning("YouTube can't play video {videoId}: error {code}.", {
            videoId,
            code: event.data,
          }),
      },
    }),
  (cause) => cause,
);

/** The player's state as the contract names it, or `undefined` for one it doesn't report. */
const stateOf = (api: typeof YT, code: YT.PlayerState) =>
  match(code)
    .returnType<EmbeddedPlayerState | undefined>()
    .with(api.PlayerState.PLAYING, () => "playing")
    .with(api.PlayerState.PAUSED, () => "paused")
    .with(api.PlayerState.ENDED, () => "ended")
    .with(api.PlayerState.BUFFERING, () => "buffering")
    .with(api.PlayerState.CUED, () => "cued")
    .otherwise(() => undefined);

/** Whether `ready` settles before the player's timeout. */
function readyInTime(ready: Promise<void>) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    ready.then(() => true),
    new Promise<boolean>((resolve) => {
      timeout = setTimeout(() => resolve(false), playerReadyTimeoutMs);
    }),
  ]).finally(() => clearTimeout(timeout));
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
    const script = document.createElement("script");
    const previousReady = window.onYouTubeIframeAPIReady;
    /** Undoes the attempt, so a later mount starts afresh. */
    const fail = (error: Error) => {
      clearTimeout(timeout);
      script.remove();
      window.onYouTubeIframeAPIReady = previousReady;
      reject(error);
    };
    const timeout = setTimeout(
      () => fail(new Error(`The IFrame Player API didn't load within ${apiLoadTimeoutMs} ms.`)),
      apiLoadTimeoutMs,
    );
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      clearTimeout(timeout);
      resolve(window.YT);
    };
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.addEventListener("error", (event) =>
      fail(new Error("The IFrame Player API's script failed to load.", { cause: event })),
    );
    document.head.append(script);
  });
}
