import { getLogger } from "@logtape/logtape";
import { useEffect } from "react";
import { errorCode } from "./error-code";

const logger = getLogger(["app", "shell"]);

/** Shown inside the shell when a page or its loader fails, so navigation stays usable. */
export function ErrorPanel({ error }: { error: unknown }) {
  const code = errorCode(error);
  useEffect(() => {
    logger.error("A page failed with {code}.", { code, error });
  }, [code, error]);

  return (
    <section role="alert" className="rounded-lg border border-destructive/40 p-4">
      <h2 className="font-semibold text-destructive">This page couldn't be shown.</h2>
      <p className="mt-1 text-muted-foreground text-sm">Error code: {code}</p>
    </section>
  );
}
