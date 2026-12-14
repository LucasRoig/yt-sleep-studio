import { useEffect, useRef } from "react";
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
 * New `edits` apply from the next check, without restarting the following: only a new player
 * does that.
 *
 * In a hidden tab, browsers slow timers to about 1 s, so a few hundred ms of a Cut can leak.
 * Chrome slows them further in a tab hidden for minutes, but not in one playing sound.
 * `requestAnimationFrame` would stop altogether there.
 */
export function useSkipCuts(player: EmbeddedPlayerHandle | undefined, edits: Edit[]) {
  const editsRef = useRef(edits);
  useEffect(() => {
    editsRef.current = edits;
  }, [edits]);

  useEffect(() => {
    if (player === undefined) {
      return;
    }
    const handle = player;
    let playing = false;
    /**
     * Whether the current visit to a Cut that reaches the end has already seeked there. YouTube may
     * land a few ms short of the end: this stops seeking again on every poll.
     */
    let soughtToEnd = false;
    let poll: ReturnType<typeof setInterval> | undefined;
    let boundary: ReturnType<typeof setTimeout> | undefined;

    function check() {
      clearTimeout(boundary);
      const edits = editsRef.current;
      let timeMs = handle.getCurrentTimeMs();
      const { skipToMs } = playbackAt(edits, timeMs);
      if (skipToMs === undefined) {
        soughtToEnd = false;
      } else {
        const durationMs = handle.getDurationMs();
        const reachesEnd = durationMs > 0 && skipToMs >= durationMs;
        const targetMs = reachesEnd ? durationMs : skipToMs;
        if (targetMs > timeMs && !(reachesEnd && soughtToEnd)) {
          handle.seekToMs(targetMs);
          soughtToEnd = reachesEnd;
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

    const stopListening = handle.onStateChange((state) => {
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
  }, [player]);
}
