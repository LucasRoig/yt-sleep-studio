import ky, { isHTTPError, isNetworkError, isTimeoutError, type Options } from "ky";
import { ok, ResultAsync } from "neverthrow";
import { z } from "zod";
import { errorWithCause } from "#src/results/error-with-cause";
import { asResult } from "#src/results/merge-result";
import type { YouTube } from "./youtube";

/**
 * The YouTube module on YouTube itself. A video is looked up through the oEmbed endpoint, which
 * needs no API key and answers any origin.
 *
 * `fetch` replaces the browser's, for tests.
 */
export function createYouTubePlayer({ fetch }: { fetch?: Options["fetch"] } = {}) {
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

  const youtube: YouTube = {
    lookUpVideo: (videoId) => new ResultAsync(lookUpVideo(videoId).then(asResult)),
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
