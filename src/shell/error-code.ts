import { ResultError } from "#src/results/or-throw";

/** The code shown to the user for a failure: the error value's `kind`, or a generic code for a bug. */
export function errorCode(error: unknown) {
  return error instanceof ResultError ? error.kind : "UNEXPECTED_ERROR";
}
