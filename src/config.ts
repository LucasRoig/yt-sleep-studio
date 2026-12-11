import { z } from "zod";

const configSchema = z
  .object({
    VITE_STORAGE: z.enum(["github", "fake"]).default("github"),
    VITE_LOG_LEVEL: z.enum(["trace", "debug", "info", "warning", "error", "fatal"]).default("info"),
  })
  .transform((env) => ({
    storage: env.VITE_STORAGE,
    logLevel: env.VITE_LOG_LEVEL,
  }));

/**
 * Parses the build-time configuration from `import.meta.env`. Called once, by `main.tsx`;
 * every other module receives the values from the app's root.
 * Throws when the configuration is invalid: a build that can't start must fail visibly.
 */
export function readConfig() {
  const parsed = configSchema.safeParse(import.meta.env);
  if (!parsed.success) {
    throw new Error(`Invalid build-time configuration:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
