import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { useStorage } from "#src/services";
import { Button } from "#src/ui-kit/button";
import { libraryUrl } from "#src/urls";
import { ConnectDevice } from "./connect-device";

/**
 * The app chrome around every screen, with Disconnect while this device is connected. After
 * Disconnect it shows the setup screen instead of `children`, until `onConnected` has loaded the
 * screen again.
 */
export function ShellLayout({
  children,
  onConnected,
}: {
  children: ReactNode;
  onConnected: () => Promise<unknown>;
}) {
  const storage = useStorage();
  const queryClient = useQueryClient();
  const [isDisconnected, setIsDisconnected] = useState(false);

  function disconnect() {
    storage.disconnect();
    // What was read from this data repo mustn't show once another one is connected.
    queryClient.removeQueries();
    setIsDisconnected(true);
  }

  async function reconnected() {
    await onConnected();
    setIsDisconnected(false);
  }

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <header className="border-b">
        <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to={libraryUrl()} className="font-semibold text-lg">
            YT Sleep Studio
          </Link>
          {!isDisconnected && storage.connectedRepo() !== undefined && (
            <Button variant="ghost" onClick={disconnect}>
              Disconnect
            </Button>
          )}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {isDisconnected ? <ConnectDevice repo={undefined} onConnected={reconnected} /> : children}
      </main>
    </div>
  );
}
