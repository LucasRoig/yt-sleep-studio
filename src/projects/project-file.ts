import { ok } from "neverthrow";
import { z } from "zod";
import { errorWithCause } from "#src/results/error-with-cause";
import type { Project } from "./project";

// The Project file module: the only code that knows the Project file shape, in every version.
// A version's schema never changes once released. Changing the format adds a version, its schema
// and one pure upgrade step from the version before it.

const millisecondsSchema = z.int().nonnegative();

const projectFileV1Schema = z.object({
  formatVersion: z.literal(1),
  id: z.uuid(),
  title: z.string(),
  videoId: z.string().min(1),
  edits: z.array(
    z.discriminatedUnion("kind", [
      z
        .object({ kind: z.literal("cut"), startMs: millisecondsSchema, endMs: millisecondsSchema })
        .refine((cut) => cut.startMs < cut.endMs, "A Cut ends after it starts"),
      z
        .object({
          kind: z.literal("volume-change"),
          startMs: millisecondsSchema,
          endMs: millisecondsSchema,
          level: z.number().min(0).max(1),
          fadeMs: millisecondsSchema.optional(),
        })
        .refine((change) => change.startMs < change.endMs, "A Volume change ends after it starts"),
    ]),
  ),
});

/** The current version: the one files are written in, and every older one is upgraded to. */
const CURRENT_FORMAT_VERSION = 1;
const currentProjectFileSchema = projectFileV1Schema;
type CurrentProjectFile = z.infer<typeof currentProjectFileSchema>;

/**
 * Reads each known `formatVersion` and upgrades it to the current one. When v2 arrives, v1's entry
 * becomes `projectFileV1Schema.transform(upgradeV1ToV2)` and v2's entry is its own schema.
 */
const readersByVersion = new Map<number, z.ZodType<CurrentProjectFile, unknown>>([
  [1, projectFileV1Schema],
]);

const formatVersionSchema = z.object({ formatVersion: z.int().positive() });

/**
 * Parses a Project file read as `unknown`, in any known version, into a Project. An upgraded file
 * is not written back: it is saved in the current version at its next save.
 */
export function parseProjectFile(raw: unknown) {
  const header = formatVersionSchema.safeParse(raw);
  if (!header.success) {
    return errorWithCause("PROJECT_FILE_INVALID", header.error);
  }
  const { formatVersion } = header.data;
  if (formatVersion > CURRENT_FORMAT_VERSION) {
    return errorWithCause("PROJECT_FILE_FROM_NEWER_APP", { formatVersion });
  }
  const reader = readersByVersion.get(formatVersion);
  if (reader === undefined) {
    return errorWithCause("PROJECT_FILE_INVALID", { formatVersion });
  }
  const file = reader.safeParse(raw);
  if (!file.success) {
    return errorWithCause("PROJECT_FILE_INVALID", file.error);
  }
  const { id, title, videoId, edits } = file.data;
  const project: Project = { id, title, videoId, edits };
  return ok(project);
}

/**
 * Validates a Project and writes it as a file in the current version: JSON pretty-printed with
 * 2 spaces and ending with a newline, so each commit's diff in the data repo is readable.
 */
export function serializeProjectFile(project: Project) {
  const file = currentProjectFileSchema.safeParse({
    formatVersion: CURRENT_FORMAT_VERSION,
    id: project.id,
    title: project.title,
    videoId: project.videoId,
    edits: project.edits,
  });
  if (!file.success) {
    return errorWithCause("PROJECT_INVALID", file.error);
  }
  return ok(`${JSON.stringify(file.data, null, 2)}\n`);
}
