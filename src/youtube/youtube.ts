import type { ResultAsync } from "neverthrow";

/**
 * The YouTube module's contract: the only way the app reaches YouTube. Callers pass video ids and
 * get back domain values or error values.
 *
 * It looks videos up and mounts the Embedded player. Reading the time, seeking and setting the
 * volume come with Cuts and Volume changes.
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
   * autoplay. `destroy()` removes it. The error values mean YouTube's player API couldn't load
   * (offline, an ad blocker, a timeout). A video that can't play is not an error value: YouTube
   * shows its own message in the player.
   */
  mountPlayer: (
    element: HTMLElement,
    videoId: string,
  ) => ResultAsync<
    { destroy(): void },
    { kind: "NETWORK_ERROR"; cause?: unknown } | { kind: "UNEXPECTED_ERROR"; cause?: unknown }
  >;
};
