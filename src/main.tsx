import { getLogger } from "@logtape/logtape";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { match } from "ts-pattern";
import { z } from "zod";
import { AppRoot, createQueryClient } from "#src/app-root";
import { configResult } from "#src/config";
import { configureLogging } from "#src/logger";
import { createRouter } from "#src/router";
import { createGitHubStorage, readDeviceConnection } from "#src/storage/github-storage";
import { createYouTubePlayer } from "#src/youtube/youtube-player";
import "./styles.css";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error('index.html has no element with id "root".');
}

// 1. Configuration. An invalid one is shown on the page, not only in the console.
if (!configResult.success) {
  const message = `Invalid build-time configuration:\n${z.prettifyError(configResult.error)}`;
  rootElement.textContent = message;
  throw new Error(message);
}
const config = configResult.data;

// 2. Logging.
configureLogging(config.logLevel);
getLogger(["app", "startup"]).info("Starting with storage {storage}.", {
  storage: config.storage,
});

// 3. The device's connection, kept in local storage. The fake storage module has its own.
const connection = config.storage === "github" ? readDeviceConnection() : undefined;

// 4. The storage module and the YouTube module. Looking a video up is harmless, so `pnpm dev` uses
// the real YouTube module too.
const storage = await match(config.storage)
  .with("fake", async () => {
    // Vite inlines this variable at build time, so in a build without the fake the import below is
    // dead code and the fake isn't emitted at all. The parsed config has already validated it.
    if (import.meta.env.VITE_STORAGE !== "fake") {
      throw new Error("The parsed config and VITE_STORAGE disagree.");
    }
    return (await import("#src/storage/storage.fake")).createFakeStorage();
  })
  .with("github", () => createGitHubStorage({ connection }))
  .exhaustive();
const youtube = createYouTubePlayer();

// 5. The QueryClient and the router, once, outside React: loaders reach both through the router.
const queryClient = createQueryClient();
const router = createRouter(queryClient, storage);

// 6. Render.
createRoot(rootElement).render(
  <StrictMode>
    <AppRoot queryClient={queryClient} storage={storage} youtube={youtube} router={router} />
  </StrictMode>,
);
