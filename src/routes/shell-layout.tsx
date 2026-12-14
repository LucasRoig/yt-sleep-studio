import { Outlet, useRouteError } from "react-router";
import { ErrorPanel } from "#src/shell/error-panel";
import { ShellLayout } from "#src/shell/shell-layout";

/** The layout route every screen renders in. */
export function ShellLayoutRoute() {
  return (
    <ShellLayout>
      <Outlet />
    </ShellLayout>
  );
}

/** The shell's error element: a page or loader failure, shown in the shell. */
export function ShellErrorRoute() {
  return (
    <ShellLayout>
      <ErrorPanel error={useRouteError()} />
    </ShellLayout>
  );
}
