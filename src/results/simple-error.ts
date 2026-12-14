import { err, errAsync } from "neverthrow";

/** An error value with no detail. Keeps `kind` a literal, where a bare `err({ kind })` widens it. */
export const simpleError = <K extends string>(kind: K) => err({ kind, cause: undefined });

/** `simpleError` for a function returning `ResultAsync` without awaiting anything. */
export const simpleErrorAsync = <K extends string>(kind: K) => errAsync({ kind, cause: undefined });
