import { useEffect, useRef } from "react";
import type { Edit } from "#src/edits/edit";
import { playbackAt } from "#src/edits/playback-at";
import type { EmbeddedPlayerHandle } from "#src/youtube/youtube";

/** How often the time is read while the video plays. */
const pollMs = 250;

/**
 * Follows the Embedded player and applies `edits`, however the time got where it is: playing, the
 * user scrubbing, or the start of the video. It seeks past every Cut, and sets the volume to the
 * level of the Volume changes, Fades included.
 *
 * - As soon as there is a player, it is cued past a Cut covering its time and set to the level
 *   there, before the user presses play, so no audio leaks at 0:00.
 * - While it plays, the time is read every 250 ms, and a one-off timer is aimed at the next
 *   boundary: a Cut's start, a Volume change's start or end, the end of a Fade's ramp. Paused or
 *   ended, nothing runs. Each change of state is checked right away. A Fade moves in poll steps.
 * - A Cut that reaches the end of the video seeks to the end, so YouTube shows its "ended" state.
 * - The level is relative to the user's volume: the volume set is `round(base × level)`, where
 *   `base` is YouTube's volume when the player is ready. When the volume differs from what was last
 *   set, the user moved the slider, and the new value becomes `base`, applied at once. Mute is left
 *   to the user.
 *
 * New `edits` apply from the next check, without restarting the following: only a new player
 * does that.
 *
 * In a hidden tab, browsers slow timers to about 1 s, so a few hundred ms of a Cut can leak.
 * Chrome slows them further in a tab hidden for minutes, but not in one playing sound.
 * `requestAnimationFrame` would stop altogether there.
 */
export function useApplyEdits(player: EmbeddedPlayerHandle | undefined, edits: Edit[]) {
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
    /** The user's volume, and the volume last set, before the first check sets one. */
    let baseVolume = handle.getVolume();
    let volumeSet: number | undefined;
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
      const { level, nextBoundaryMs } = playbackAt(edits, timeMs);
      applyLevel(level);
      if (playing && nextBoundaryMs !== undefined) {
        boundary = setTimeout(check, nextBoundaryMs - timeMs);
      }
    }

    function applyLevel(level: number) {
      const volume = handle.getVolume();
      if (volumeSet !== undefined && volume !== volumeSet) {
        baseVolume = volume;
      }
      volumeSet = Math.round(baseVolume * level);
      if (volumeSet !== volume) {
        handle.setVolume(volumeSet);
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
