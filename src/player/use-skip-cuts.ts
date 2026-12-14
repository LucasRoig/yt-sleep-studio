import { useEffect } from "react";
import type { Edit } from "#src/edits/edit";
import { playbackAt } from "#src/edits/playback-at";
import type { EmbeddedPlayerHandle } from "#src/youtube/youtube";

/** How often the time is read while the video plays. */
const pollMs = 250;

/**
 * Follows the Embedded player and seeks past every Cut in `edits`, however the time got into it:
 * playing, the user scrubbing, or the start of the video.
 *
 * - As soon as there is a player, it is cued past a Cut covering its time, before the user presses
 *   play, so no audio leaks at 0:00.
 * - While it plays, the time is read every 250 ms, and a one-off timer is aimed at the next Cut's
 *   start. Paused or ended, nothing runs. Each change of state is checked right away.
 * - A Cut that reaches the end of the video seeks to the end, so YouTube shows its "ended" state.
 *
 * In a hidden tab, browsers slow timers to about 1 s, so a few hundred ms of a Cut can leak.
 * `requestAnimationFrame` would stop altogether there.
 */
export function useSkipCuts(player: EmbeddedPlayerHandle | undefined, edits: Edit[]) {
  useEffect(() => {
    if (player === undefined) {
      return;
    }
    let playing = false;
    let poll: ReturnType<typeof setInterval> | undefined;
    let boundary: ReturnType<typeof setTimeout> | undefined;

    function check() {
      if (player === undefined) {
        return;
      }
      clearTimeout(boundary);
      let timeMs = player.getCurrentTimeMs();
      const { skipToMs } = playbackAt(edits, timeMs);
      if (skipToMs !== undefined) {
        const durationMs = player.getDurationMs();
        const targetMs = durationMs > 0 ? Math.min(skipToMs, durationMs) : skipToMs;
        if (targetMs > timeMs) {
          player.seekToMs(targetMs);
          timeMs = targetMs;
        }
      }
      const { nextBoundaryMs } = playbackAt(edits, timeMs);
      if (playing && nextBoundaryMs !== undefined) {
        boundary = setTimeout(check, nextBoundaryMs - timeMs);
      }
    }

    function stopFollowing() {
      clearInterval(poll);
      clearTimeout(boundary);
      poll = undefined;
    }

    const stopListening = player.onStateChange((state) => {
      playing = state === "playing";
      if (playing) {
        poll ??= setInterval(check, pollMs);
      } else {
        stopFollowing();
      }
      // Ended needs no check, and a check while cued could cue again and again.
      if (state !== "ended" && state !== "cued") {
        check();
      }
    });
    check();

    return () => {
      stopListening();
      stopFollowing();
    };
  }, [player, edits]);
}
