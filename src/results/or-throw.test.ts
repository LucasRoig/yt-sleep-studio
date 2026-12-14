import { ok } from "neverthrow";
import { describe, expect, it } from "vitest";
import { errorWithCause } from "#src/results/error-with-cause";
import { orThrow, ResultError } from "#src/results/or-throw";
import { simpleError } from "#src/results/simple-error";

describe("orThrow", () => {
  it("returns the value of an Ok", () => {
    expect(orThrow(ok(42))).toBe(42);
  });

  it("throws a ResultError carrying the kind of an Err", () => {
    expect(() => orThrow(simpleError("TOKEN_REJECTED"))).toThrow(ResultError);
    try {
      orThrow(simpleError("TOKEN_REJECTED"));
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as ResultError).kind).toBe("TOKEN_REJECTED");
    }
  });

  it("keeps the cause of an Err", () => {
    const cause = new Error("offline");
    try {
      orThrow(errorWithCause("NETWORK_ERROR", cause));
    } catch (error) {
      expect((error as ResultError).kind).toBe("NETWORK_ERROR");
      expect((error as ResultError).cause).toBe(cause);
    }
    expect.assertions(2);
  });
});
