import { getLogger } from "@logtape/logtape";
import { useEffect, useRef, useState } from "react";
import type { Edit } from "#src/edits/edit";
import type { ExtractErr } from "#src/results/merge-result";
import { useYouTube } from "#src/services";
import type { EmbeddedPlayerHandle, YouTube } from "#src/youtube/youtube";
import { useSkipCuts } from "./use-skip-cuts";

const logger = getLogger(["app", "player"]);

type MountFailure = ExtractErr<Awaited<ReturnType<YouTube["mountPlayer"]>>>;

/**
 * The Embedded player for a Source video, full width at 16:9, skipping every Cut in `edits`. It is
 * mounted when the component mounts and destroyed when it unmounts. If it can't be mounted, a
 * message with the error's code takes its place.
 */
export function EmbeddedPlayer({ videoId, edits }: { videoId: string; edits: Edit[] }) {
  const youtube = useYouTube();
  const containerRef = useRef<HTMLDivElement>(null);
  // The failure belongs to one video: another video gets a fresh try.
  const [failure, setFailure] = useState<{ videoId: string; kind: MountFailure["kind"] }>();
  const [player, setPlayer] = useState<EmbeddedPlayerHandle>();
  useSkipCuts(player, edits);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return;
    }
    let unmounted = false;
    let destroy: (() => void) | undefined;
    void youtube.mountPlayer(container, videoId).then((result) => {
      if (result.isErr()) {
        if (!unmounted) {
          logger.error("The Embedded player couldn't be mounted: {kind}.", { ...result.error });
          setFailure({ videoId, kind: result.error.kind });
        }
        return;
      }
      // Unmounted while mounting, as StrictMode does in dev: the player goes straight away.
      if (unmounted) {
        result.value.destroy();
        return;
      }
      destroy = () => result.value.destroy();
      setPlayer(result.value);
    });
    return () => {
      unmounted = true;
      destroy?.();
      setPlayer(undefined);
    };
  }, [youtube, videoId]);

  if (failure?.videoId === videoId) {
    return (
      <section role="alert" className="w-full rounded-lg border border-destructive/40 p-4">
        <h2 className="font-semibold text-destructive">The video couldn't be loaded.</h2>
        <p className="mt-1 text-muted-foreground text-sm">Error code: {failure.kind}</p>
      </section>
    );
  }
  return <div ref={containerRef} className="aspect-video w-full overflow-hidden rounded-lg" />;
}
