import { getLogger } from "@logtape/logtape";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { readConfig } from "./config";
import { configureLogging } from "./logger";
import "./styles.css";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error('index.html has no element with id "root".');
}

// 1. Configuration. An invalid one is shown on the page, not only in the console.
let config: ReturnType<typeof readConfig>;
try {
  config = readConfig();
} catch (error) {
  rootElement.textContent = error instanceof Error ? error.message : String(error);
  throw error;
}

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
