import { getLogger } from "@logtape/logtape";
import { useEffect } from "react";
import { Link } from "react-router";
import { match } from "ts-pattern";
import { libraryUrl } from "#src/urls";
import { errorCode } from "./error-code";

const logger = getLogger(["app", "shell"]);

/** What reached the root route's error element. */
export type RootFailure = { kind: "unknown-url" } | { kind: "error"; error: unknown };

/**
 * The last resort, outside the shell: an unknown URL, or a failure the shell itself couldn't show.
 */
export function RootError({ failure }: { failure: RootFailure }) {
  const { heading, code } = match(failure)
    .with({ kind: "unknown-url" }, () => ({
      heading: "This page doesn't exist.",
      code: "PAGE_NOT_FOUND",
    }))
    .with({ kind: "error" }, ({ error }) => ({
      heading: "Something went wrong.",
      code: errorCode(error),
    }))
    .exhaustive();
  useEffect(() => {
    if (failure.kind === "error") {
      logger.error("The app failed with {code}.", { code, error: failure.error });
    }
  }, [code, failure]);

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-2 bg-background p-4 text-foreground">
      <h1 className="font-semibold text-2xl">{heading}</h1>
      <p className="text-muted-foreground text-sm">Error code: {code}</p>
      <Link to={libraryUrl()} className="underline">
        Back to the Library
      </Link>
    </main>
  );
}
