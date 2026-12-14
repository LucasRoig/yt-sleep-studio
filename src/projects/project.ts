import type { Edit } from "#src/edits/edit";

/** One Source video together with the Edits made to it. */
export type Project = {
  /** A random UUID, fixed at creation. It names the Project file and appears in the Player URL. */
  id: string;
  title: string;
  /** The Source video's YouTube id. */
  videoId: string;
  edits: Edit[];
};
