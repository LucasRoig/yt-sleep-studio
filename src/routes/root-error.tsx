import { isRouteErrorResponse, useRouteError } from "react-router";
import { RootError } from "#src/shell/root-error";

/** The root route's error element, the last resort: an unknown URL or an error outside the shell. */
export function RootErrorRoute() {
  const error = useRouteError();
  return (
    <RootError error={error} isUnknownUrl={isRouteErrorResponse(error) && error.status === 404} />
  );
}
