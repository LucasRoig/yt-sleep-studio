import { ok, type Result, ResultAsync } from "neverthrow";
import { errorWithCause } from "#src/results/error-with-cause";
import { asResult, type ExtractErr } from "#src/results/merge-result";
import { simpleError } from "#src/results/simple-error";
import type { YouTube } from "./youtube";

/** The error values a function of the YouTube contract can return. */
type ErrorOf<F extends keyof YouTube> = ExtractErr<Awaited<ReturnType<YouTube[F]>>>;

/**
 * The YouTube module in memory, for tests. It holds the titles of the videos it knows, keyed by
 * video id: any other video is unavailable. `failWith` scripts a failure.
 */
export function createFakeYouTube(videos: Record<string, string> = {}) {
  function lookUpVideo(videoId: string) {
    const title = videos[videoId];
    if (title === undefined) {
      return simpleError("VIDEO_UNAVAILABLE");
    }
    return ok({ title });
  }

  const failures: { [F in keyof YouTube]?: ErrorOf<F> } = {};

  const youtube: YouTube = {
    lookUpVideo: (videoId) => asResultAsync(failure(failures.lookUpVideo) ?? lookUpVideo(videoId)),
  };
  return {
    ...youtube,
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
