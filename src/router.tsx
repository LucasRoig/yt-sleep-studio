import type { QueryClient } from "@tanstack/react-query";
import { createHashRouter } from "react-router";
import { ListProjectsRoute, listProjectsLoader } from "#src/routes/list-projects";
import { PlayProjectRoute, playProjectLoader } from "#src/routes/play-project";
import { RootErrorRoute } from "#src/routes/root-error";
import { ShellErrorRoute, ShellLayoutRoute } from "#src/routes/shell-layout";
import type { Storage } from "#src/storage/storage";

/**
 * The route table. URLs are hash routes, such as `#/play/<project-id>`. Loaders warm the
 * QueryClient's cache through the storage module, so the router is built with both.
 */
export function createRouter(queryClient: QueryClient, storage: Storage) {
  return createHashRouter([
    {
      path: "/",
      errorElement: <RootErrorRoute />,
      children: [
        {
          element: <ShellLayoutRoute />,
          errorElement: <ShellErrorRoute />,
          children: [
            {
              index: true,
              loader: listProjectsLoader(queryClient, storage),
              element: <ListProjectsRoute />,
            },
            {
              path: "play/:projectId",
              loader: playProjectLoader(queryClient, storage),
              element: <PlayProjectRoute />,
            },
          ],
        },
      ],
    },
  ]);
}
