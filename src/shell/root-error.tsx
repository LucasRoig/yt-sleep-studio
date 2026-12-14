import { getLogger } from "@logtape/logtape";
import { useEffect } from "react";
import { Link } from "react-router";
import { libraryUrl } from "#src/urls";
import { errorCode } from "./error-code";

const logger = getLogger(["app", "shell"]);

/**
 * The last resort, outside the shell: an unknown URL, or a failure the shell itself couldn't show.
 */
export function RootError({ error, isUnknownUrl }: { error: unknown; isUnknownUrl: boolean }) {
  const code = isUnknownUrl ? "PAGE_NOT_FOUND" : errorCode(error);
  useEffect(() => {
    if (!isUnknownUrl) {
      logger.error("The app failed with {code}.", { code, error });
    }
  }, [code, error, isUnknownUrl]);

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-2 bg-background p-4 text-foreground">
      <h1 className="font-semibold text-2xl">
        {isUnknownUrl ? "This page doesn't exist." : "Something went wrong."}
      </h1>
      <p className="text-muted-foreground text-sm">Error code: {code}</p>
      <Link to={libraryUrl()} className="underline">
        Back to the Library
      </Link>
    </main>
  );
}
