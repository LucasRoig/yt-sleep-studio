import { match } from "ts-pattern";
import type { Edit, VolumeChange } from "./edit";

/**
 * What the player must do at playback time `timeMs`, given a Project's Edits. Times are integer
 * milliseconds of the Source video.
 *
 * - `skipToMs`: the time is inside a Cut, so playback jumps to where it ends. Cuts that overlap or
 *   touch count as one, so one seek clears them all.
 * - `level`: the level to play at, between 0 and 1, from the Volume changes. Inside a Cut, it is
 *   the level at `skipToMs`, where playback goes on.
 * - `nextBoundaryMs`: the next time after that where something changes, so the caller can aim a
 *   timer at it.
 *
 * `skipToMs` and `nextBoundaryMs` are absent when there is nothing to do.
 */
export function playbackAt(edits: Edit[], timeMs: number) {
  const cuts = mergedCuts(edits);
  const current = cuts.find((cut) => cut.startMs <= timeMs && timeMs < cut.endMs);
  const atMs = current?.endMs ?? timeMs;
  const changes = volumeChanges(edits).map(withRamps);
  const boundaries = [
    ...cuts.map((cut) => cut.startMs),
    ...changes.flatMap((change) => [
      change.startMs,
      change.fullFromMs,
      change.fullUntilMs,
      change.endMs,
    ]),
  ].filter((boundaryMs) => boundaryMs > atMs);
  return {
    skipToMs: current?.endMs,
    level: levelAt(changes, atMs),
    nextBoundaryMs: boundaries.length > 0 ? Math.min(...boundaries) : undefined,
  };
}

/** The Volume changes among `edits`, in the order of the list. */
const volumeChanges = (edits: Edit[]) =>
  edits.flatMap((edit) =>
    match(edit)
      .with({ kind: "cut" }, () => [])
      .with({ kind: "volume-change" }, (change) => [change])
      .exhaustive(),
  );

/**
 * A Volume change with its Fade placed inside its range: the level ramps from 1 at `startMs` to
 * `level` at `fullFromMs`, and back from `level` at `fullUntilMs` to 1 at `endMs`. A Fade longer
 * than half the range is clamped to half of it.
 */
function withRamps(change: VolumeChange) {
  const fadeMs = Math.min(change.fadeMs ?? 0, (change.endMs - change.startMs) / 2);
  return {
    ...change,
    fullFromMs: change.startMs + fadeMs,
    fullUntilMs: change.endMs - fadeMs,
  };
}

/**
 * The level at `timeMs`. Volume changes shouldn't overlap, but a hand-edited file may hold some:
 * the later one in the list wins, so the Player never breaks.
 */
function levelAt(changes: ReturnType<typeof withRamps>[], timeMs: number) {
  const change = changes.findLast(({ startMs, endMs }) => startMs <= timeMs && timeMs < endMs);
  if (change === undefined) {
    return 1;
  }
  const { startMs, endMs, level, fullFromMs, fullUntilMs } = change;
  if (timeMs < fullFromMs) {
    return 1 + ((level - 1) * (timeMs - startMs)) / (fullFromMs - startMs);
  }
  if (timeMs > fullUntilMs) {
    return level + ((1 - level) * (timeMs - fullUntilMs)) / (endMs - fullUntilMs);
  }
  return level;
}

/** The Cuts among `edits`, sorted, with the ones that overlap or touch merged into one. */
function mergedCuts(edits: Edit[]) {
  const sorted = edits
    .flatMap((edit) =>
      match(edit)
        .with({ kind: "cut" }, ({ startMs, endMs }) => [{ startMs, endMs }])
        .with({ kind: "volume-change" }, () => [])
        .exhaustive(),
    )
    .sort((a, b) => a.startMs - b.startMs);
  const merged: { startMs: number; endMs: number }[] = [];
  for (const cut of sorted) {
    const last = merged.at(-1);
    if (last !== undefined && cut.startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, cut.endMs);
    } else {
      merged.push(cut);
    }
  }
  return merged;
}
