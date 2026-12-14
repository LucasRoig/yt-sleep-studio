import type { ResultAsync } from "neverthrow";

/**
 * The YouTube module's contract: the only way the app reaches YouTube. Callers pass video ids and
 * get back domain values or error values.
 *
 * It looks videos up and mounts the Embedded player, which it then reads, moves and sets the volume
 * of through a handle.
 */
export type YouTube = {
  /**
   * What YouTube says about a video. `VIDEO_UNAVAILABLE`: the video doesn't exist, or can't be
   * embedded. The other kinds mean YouTube couldn't answer.
   */
  lookUpVideo: (
    videoId: string,
  ) => ResultAsync<
    { title: string },
    | { kind: "VIDEO_UNAVAILABLE"; cause?: unknown }
    | { kind: "RATE_LIMITED"; cause?: unknown }
    | { kind: "NETWORK_ERROR"; cause?: unknown }
    | { kind: "UNEXPECTED_ERROR"; cause?: unknown }
  >;
  /**
   * Mounts the Embedded player for a video inside `element`, with YouTube's own controls and no
   * autoplay, and returns its handle once the player is ready. The error values mean YouTube's
   * player API or the player itself couldn't load (offline, an ad blocker, a timeout). A video that
   * can't play is not an error value: YouTube shows its own message in the player.
   */
  mountPlayer: (
    element: HTMLElement,
    videoId: string,
  ) => ResultAsync<
    EmbeddedPlayerHandle,
    { kind: "NETWORK_ERROR"; cause?: unknown } | { kind: "UNEXPECTED_ERROR"; cause?: unknown }
  >;
};

/** What the Embedded player reports about its playback, whoever changed it. */
export type EmbeddedPlayerState = "playing" | "paused" | "ended" | "buffering" | "cued";

/**
 * A mounted Embedded player. Times are integer milliseconds of the Source video. After
 * `destroy()`, which removes the player, the other functions do nothing, and the times and the
 * volume read 0.
 */
export type EmbeddedPlayerHandle = {
  getCurrentTimeMs(): number;
  /** The video's length, or 0 while YouTube doesn't know it yet. */
  getDurationMs(): number;
  /**
   * Moves playback to `ms` without starting it: a player not started yet stays on its thumbnail,
   * cued at `ms`, and a paused one stays paused.
   */
  seekToMs(ms: number): void;
  /**
   * The volume of YouTube's own slider, from 0 to 100, whoever set it last: the user or the app. It
   * ignores mute, which belongs to the user: the module never mutes, unmutes or reads mute.
   */
  getVolume(): number;
  /** Sets YouTube's volume slider to `volume`, from 0 to 100. */
  setVolume(volume: number): void;
  /** Calls `listener` on each change of state. Returns the function that stops it. */
  onStateChange(listener: (state: EmbeddedPlayerState) => void): () => void;
  destroy(): void;
};
