import { match } from "ts-pattern";
import type { Edit } from "./edit";

/**
 * What the player must do at playback time `timeMs`, given a Project's Edits. Times are integer
 * milliseconds of the Source video.
 *
 * - `skipToMs`: the time is inside a Cut, so playback jumps to where it ends. Cuts that overlap or
 *   touch count as one, so one seek clears them all.
 * - `nextBoundaryMs`: where the next Cut after the time starts, so the caller can aim a timer at it.
 *
 * Either is absent when there is nothing to do. Volume changes come with their own issue.
 */
export function playbackAt(edits: Edit[], timeMs: number) {
  const cuts = mergedCuts(edits);
  const current = cuts.find((cut) => cut.startMs <= timeMs && timeMs < cut.endMs);
  const next = cuts.find((cut) => cut.startMs > timeMs);
  return { skipToMs: current?.endMs, nextBoundaryMs: next?.startMs };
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
