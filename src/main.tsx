import { getLogger } from "@logtape/logtape";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { z } from "zod";
import { configResult } from "./config";
import { configureLogging } from "./logger";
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

// 3. Render.
createRoot(rootElement).render(
  <StrictMode>
    <main className="flex min-h-svh items-center justify-center bg-background text-foreground">
      <h1 className="font-semibold text-2xl">YT Sleep Studio</h1>
    </main>
  </StrictMode>,
);
