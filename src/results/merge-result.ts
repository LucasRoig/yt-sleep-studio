import type { Err, Ok, Result } from "neverthrow";

export type ExtractOk<T> = T extends Ok<infer V, unknown> ? V : never;
export type ExtractErr<T> = T extends Err<unknown, infer E> ? E : never;

/** Merges a union of `Ok`/`Err` branches, the type a function infers, back into one `Result<T, E>`. */
export type MergeResult<T> = Result<ExtractOk<T>, ExtractErr<T>>;

/** Views an inferred union of branches as one `Result`, for `new ResultAsync(promise.then(asResult))`. */
export const asResult = <T extends Result<unknown, unknown>>(result: T) =>
  result as unknown as MergeResult<T>;
