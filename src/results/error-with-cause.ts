import { err, errAsync } from "neverthrow";

/** An error value whose detail, such as the caught exception, goes in `cause`. */
export const errorWithCause = <K extends string, C>(kind: K, cause: C) => err({ kind, cause });

/** `errorWithCause` for a function returning `ResultAsync` without awaiting anything. */
export const errorWithCauseAsync = <K extends string, C>(kind: K, cause: C) =>
  errAsync({ kind, cause });
