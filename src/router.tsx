import { createHashRouter } from "react-router";
import { RootErrorRoute } from "#src/routes/root-error";
import { ShellErrorRoute, ShellLayoutRoute } from "#src/routes/shell-layout";

/** The route table. URLs are hash routes, such as `#/play/<project-id>`. */
export function createRouter() {
  return createHashRouter([
    {
      path: "/",
      errorElement: <RootErrorRoute />,
      children: [
        {
          element: <ShellLayoutRoute />,
          errorElement: <ShellErrorRoute />,
          // The Library's route takes this index's place.
          children: [{ index: true }],
        },
      ],
    },
  ]);
}
