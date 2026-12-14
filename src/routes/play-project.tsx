import type { QueryClient } from "@tanstack/react-query";
import { type LoaderFunctionArgs, useParams } from "react-router";
import { PlayProjectPage } from "#src/player/play-project.page";
import { projectQuery } from "#src/queries";
import type { Storage } from "#src/storage/storage";

/** `#/play/<project-id>`: warms the Project. */
export const playProjectLoader =
  (queryClient: QueryClient, storage: Storage) =>
  async ({ params }: LoaderFunctionArgs) => {
    await queryClient.query(projectQuery(storage, params.projectId ?? ""));
  };

export function PlayProjectRoute() {
  const { projectId } = useParams();
  return <PlayProjectPage projectId={projectId ?? ""} />;
}
