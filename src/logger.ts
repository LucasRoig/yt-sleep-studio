import { configureSync, getConsoleSink, type LogLevel } from "@logtape/logtape";

/**
 * Configures LogTape once, at startup, with a console sink.
 * Every category starts with "app": get a logger with `getLogger(["app", <area>])`.
 */
export function configureLogging(lowestLevel: LogLevel) {
  configureSync({
    sinks: { console: getConsoleSink() },
    loggers: [
      { category: ["app"], lowestLevel, sinks: ["console"] },
      { category: ["logtape", "meta"], lowestLevel: "warning", sinks: ["console"] },
    ],
  });
}
