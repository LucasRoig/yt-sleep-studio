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
 * The build-time configuration, parsed once from `import.meta.env`. Only `main.tsx` reads it:
 * it shows a failure on the page, and passes the values down to every other module.
 */
export const configResult = configSchema.safeParse(import.meta.env);
