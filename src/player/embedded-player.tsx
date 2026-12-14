import { getLogger } from "@logtape/logtape";
import { useEffect, useRef, useState } from "react";
import { useYouTube } from "#src/services";

const logger = getLogger(["app", "player"]);

/**
 * The Embedded player for a Source video, full width at 16:9. It is mounted when the component
 * mounts and destroyed when it unmounts. If it can't be mounted, a message with the error's code
 * takes its place.
 */
export function EmbeddedPlayer({ videoId }: { videoId: string }) {
  const youtube = useYouTube();
  const containerRef = useRef<HTMLDivElement>(null);
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return;
    }
    setFailure(undefined);
    let unmounted = false;
    let destroy: (() => void) | undefined;
    void youtube.mountPlayer(container, videoId).then((result) => {
      if (result.isErr()) {
        logger.error("The Embedded player couldn't be mounted: {kind}.", { ...result.error });
        if (!unmounted) {
          setFailure(result.error.kind);
        }
        return;
      }
      // Unmounted while mounting, as StrictMode does in dev: the player goes straight away.
      if (unmounted) {
        result.value.destroy();
        return;
      }
      destroy = () => result.value.destroy();
    });
    return () => {
      unmounted = true;
      destroy?.();
    };
  }, [youtube, videoId]);

  if (failure !== undefined) {
    return (
      <section role="alert" className="w-full rounded-lg border border-destructive/40 p-4">
        <h2 className="font-semibold text-destructive">The video couldn't be loaded.</h2>
        <p className="mt-1 text-muted-foreground text-sm">Error code: {failure}</p>
      </section>
    );
  }
  return <div ref={containerRef} className="aspect-video w-full overflow-hidden rounded-lg" />;
}
