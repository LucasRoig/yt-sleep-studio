import { getLogger } from "@logtape/logtape";
import { useEffect } from "react";
import { useStorage } from "#src/services";
import { ConnectDevice } from "./connect-device";
import { errorCode } from "./error-code";

const logger = getLogger(["app", "shell"]);

/**
 * Shown inside the shell when a page or its loader fails, so navigation stays usable. A rejected
 * token (or no connection at all) shows the setup screen instead, keeping the data repo if known.
 */
export function ErrorPanel({
  error,
  onConnected,
}: {
  error: unknown;
  onConnected: () => Promise<unknown>;
}) {
  const storage = useStorage();
  const code = errorCode(error);
  useEffect(() => {
    if (code !== "TOKEN_REJECTED") {
      logger.error("A page failed with {code}.", { code, error });
    }
  }, [code, error]);

  if (code === "TOKEN_REJECTED") {
    return <ConnectDevice repo={storage.connectedRepo()} onConnected={onConnected} />;
  }
  return (
    <section role="alert" className="rounded-lg border border-destructive/40 p-4">
      <h2 className="font-semibold text-destructive">This page couldn't be shown.</h2>
      <p className="mt-1 text-muted-foreground text-sm">Error code: {code}</p>
    </section>
  );
}
