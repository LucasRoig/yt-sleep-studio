/** The kinds of Edit. Persisted in Project files, so the list is the source of the type. */
export const EDIT_KINDS = ["cut", "volume-change"] as const;
export type EditKind = (typeof EDIT_KINDS)[number];

/** A time range of the Source video that playback skips over. Times are integer milliseconds. */
export type Cut = {
  kind: "cut";
  startMs: number;
  endMs: number;
};

/**
 * A time range of the Source video played at `level`, between 0 and 1. `fadeMs` is the optional
 * Fade: how long the level takes to ramp in and out. Times are integer milliseconds.
 */
export type VolumeChange = {
  kind: "volume-change";
  startMs: number;
  endMs: number;
  level: number;
  fadeMs?: number;
};

export type Edit = Cut | VolumeChange;
