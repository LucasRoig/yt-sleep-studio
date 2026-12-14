import { ok, type Result, ResultAsync } from "neverthrow";
import { errorWithCause } from "#src/results/error-with-cause";
import { asResult, type ExtractErr } from "#src/results/merge-result";
import { simpleError } from "#src/results/simple-error";
import type { EmbeddedPlayerHandle, EmbeddedPlayerState, YouTube } from "./youtube";

/** The error values a function of the YouTube contract can return. */
type ErrorOf<F extends keyof YouTube> = ExtractErr<Awaited<ReturnType<YouTube[F]>>>;

/**
 * The YouTube module in memory, for tests. It holds the titles of the videos it knows, keyed by
 * video id: any other video is unavailable. `mountPlayer` appends a placeholder standing for the
 * Embedded player, and `mountedPlayers()` lists the videos of the players not yet destroyed.
 * `playerOf(videoId)` gives a test the controls of a mounted player (see
 * `createFakeEmbeddedPlayer`). `failWith` scripts a failure.
 */
export function createFakeYouTube(videos: Record<string, string> = {}) {
  function lookUpVideo(videoId: string) {
    const title = videos[videoId];
    if (title === undefined) {
      return simpleError("VIDEO_UNAVAILABLE");
    }
    return ok({ title });
  }

  const mounted: { videoId: string; player: FakeEmbeddedPlayer }[] = [];

  function mountPlayer(element: HTMLElement, videoId: string) {
    const placeholder = element.ownerDocument.createElement("div");
    placeholder.setAttribute("role", "region");
    placeholder.setAttribute("aria-label", "Embedded player");
    placeholder.dataset.videoId = videoId;
    element.append(placeholder);
    const player = createFakeEmbeddedPlayer(() => {
      placeholder.remove();
      mounted.splice(
        mounted.findIndex((entry) => entry.player === player),
        1,
      );
    });
    mounted.push({ videoId, player });
    return ok(player.handle);
  }

  const failures: { [F in keyof YouTube]?: ErrorOf<F> } = {};

  const youtube: YouTube = {
    lookUpVideo: (videoId) => asResultAsync(failure(failures.lookUpVideo) ?? lookUpVideo(videoId)),
    mountPlayer: (element, videoId) =>
      asResultAsync(failure(failures.mountPlayer) ?? mountPlayer(element, videoId)),
  };
  return {
    ...youtube,
    /** The video ids of the players mounted and not yet destroyed, in mounting order. */
    mountedPlayers: () => mounted.map((entry) => entry.videoId),
    /** The controls of the latest player mounted for `videoId` and not yet destroyed. */
    playerOf: (videoId: string) => mounted.findLast((entry) => entry.videoId === videoId)?.player,
    /** Makes every later call of `functionName` return `error`, until `failWith` is called again. */
    failWith<F extends keyof YouTube>(functionName: F, error: ErrorOf<F> | undefined) {
      Object.assign(failures, { [functionName]: error });
    },
  };
}

/** The scripted failure as an `Err`, or `undefined` when none is scripted. */
const failure = <E extends { kind: string; cause?: unknown }>(error: E | undefined) =>
  error === undefined ? undefined : errorWithCause(error.kind as E["kind"], error.cause);

/** A Result the fake already has, returned as the contract's `ResultAsync`. */
const asResultAsync = <R extends Result<unknown, unknown>>(result: R) =>
  new ResultAsync(Promise.resolve(asResult(result)));

type FakeEmbeddedPlayer = ReturnType<typeof createFakeEmbeddedPlayer>;

/**
 * An Embedded player in memory: the `handle` the contract returns, and controls standing for the
 * user and the video. It starts at 0, not started, at full volume (100), with a duration YouTube
 * doesn't know yet (0).
 * While playing, its time moves on with the clock (`Date.now()`, so fake timers move it too), up to
 * the duration once one is set. A seek moves the time and changes no state.
 */
function createFakeEmbeddedPlayer(onDestroy: () => void) {
  let destroyed = false;
  let durationMs = 0;
  /** The time at `anchoredAt`, and whether it has moved on since. */
  let anchorMs = 0;
  let anchoredAt = Date.now();
  let playing = false;
  let volume = 100;
  const seeks: number[] = [];
  const listeners = new Set<(state: EmbeddedPlayerState) => void>();

  function currentTimeMs() {
    const timeMs = playing ? anchorMs + (Date.now() - anchoredAt) : anchorMs;
    return durationMs > 0 ? Math.min(timeMs, durationMs) : timeMs;
  }
  function moveTo(ms: number) {
    anchorMs = ms;
    anchoredAt = Date.now();
  }
  function changeState(state: EmbeddedPlayerState) {
    moveTo(currentTimeMs());
    playing = state === "playing";
    for (const listener of listeners) {
      listener(state);
    }
  }

  const handle: EmbeddedPlayerHandle = {
    getCurrentTimeMs: () => (destroyed ? 0 : currentTimeMs()),
    getDurationMs: () => (destroyed ? 0 : durationMs),
    seekToMs(ms) {
      if (!destroyed) {
        seeks.push(ms);
        moveTo(ms);
      }
    },
    getVolume: () => (destroyed ? 0 : volume),
    setVolume(newVolume) {
      if (!destroyed) {
        volume = newVolume;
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
        onDestroy();
      }
    },
  };
  return {
    handle,
    /** The user presses play. */
    play: () => changeState("playing"),
    /** The user pauses. */
    pause: () => changeState("paused"),
    /** The video reaches its end. */
    end: () => changeState("ended"),
    /** Moves the time without a seek or a change of state, as the user scrubbing would. */
    setCurrentTimeMs: moveTo,
    /** YouTube learns the video's length. */
    setDurationMs: (ms: number) => {
      durationMs = ms;
    },
    /** The user moves YouTube's volume slider. */
    setUserVolume: (newVolume: number) => {
      volume = newVolume;
    },
    /** The volume now, as last set by the app or the user. */
    volume: () => volume,
    /** Every `seekToMs` the app made, in order. */
    seeks: () => [...seeks],
  };
}
