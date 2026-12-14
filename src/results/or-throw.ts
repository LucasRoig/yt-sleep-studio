import type { Result } from "neverthrow";
import type { ExtractErr, ExtractOk } from "./merge-result";

type ErrorValue = { kind: string; cause?: unknown };

/** The error `orThrow` throws: an `Error` carrying the error value `{ kind, cause? }`. */
export class ResultError<E extends ErrorValue = ErrorValue> extends Error {
  readonly kind: E["kind"];

  constructor(error: E) {
    super(error.kind, { cause: error.cause });
    this.name = "ResultError";
    this.kind = error.kind;
  }
}

/**
 * Returns the value of an `Ok`, or throws a `ResultError` for an `Err`. Used only inside TanStack
 * Query's query and mutation functions, which see a failure only when it is thrown.
 */
export function orThrow<R extends Result<unknown, ErrorValue>>(result: R): ExtractOk<R> {
  if (result.isErr()) {
    throw new ResultError(result.error as ExtractErr<R>);
  }
  return result.value as ExtractOk<R>;
}
