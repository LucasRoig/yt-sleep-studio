import type { QueryClient } from "@tanstack/react-query";
import { ListProjectsPage } from "#src/library/list-projects.page";
import { libraryQuery } from "#src/queries";
import type { Storage } from "#src/storage/storage";

/** `#/`: warms the Library. */
export const listProjectsLoader = (queryClient: QueryClient, storage: Storage) => async () => {
  await queryClient.query(libraryQuery(storage));
};

export function ListProjectsRoute() {
  return <ListProjectsPage />;
}
