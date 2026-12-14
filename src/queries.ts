import { queryOptions } from "@tanstack/react-query";
import { orThrow } from "#src/results/or-throw";
import type { Storage } from "#src/storage/storage";

// The query options for every read. A loader and a page share the builder, so they share the key.

/** The Library: every Project, plus the files that don't parse. */
export const libraryQuery = (storage: Storage) =>
  queryOptions({
    queryKey: ["library"],
    queryFn: async () => orThrow(await storage.loadLibrary()),
  });

/** One Project by id, with its version. */
export const projectQuery = (storage: Storage, projectId: string) =>
  queryOptions({
    queryKey: ["projects", projectId],
    queryFn: async () => orThrow(await storage.loadProject(projectId)),
  });
