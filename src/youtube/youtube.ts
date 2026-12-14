import type { ResultAsync } from "neverthrow";

/**
 * The YouTube module's contract: the only way the app reaches YouTube. Callers pass video ids and
 * get back domain values or error values.
 *
 * The embedded player comes with the Player.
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
};
