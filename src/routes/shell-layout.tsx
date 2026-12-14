import { Outlet, useLocation, useNavigate, useRouteError } from "react-router";
import { ErrorPanel } from "#src/shell/error-panel";
import { ShellLayout } from "#src/shell/shell-layout";

/** The layout route every screen renders in. */
export function ShellLayoutRoute() {
  const reloadScreen = useReloadScreen();
  return (
    <ShellLayout onConnected={reloadScreen}>
      <Outlet />
    </ShellLayout>
  );
}

/** The shell's error element: a page or loader failure, shown in the shell. */
export function ShellErrorRoute() {
  const reloadScreen = useReloadScreen();
  return (
    <ShellLayout onConnected={reloadScreen}>
      <ErrorPanel error={useRouteError()} onConnected={reloadScreen} />
    </ShellLayout>
  );
}

/**
 * Loads the current screen again, once this device is connected. A navigation to the same URL
 * reruns its loaders and, unlike a revalidation, also clears the error element.
 */
function useReloadScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  return async () => {
    await navigate(location, { replace: true });
  };
}
