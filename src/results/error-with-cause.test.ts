import { describe, expect, it } from "vitest";
import { errorWithCause, errorWithCauseAsync } from "#src/results/error-with-cause";

const cause = new Error("offline");

describe("errorWithCause", () => {
  it("is an Err holding the kind and its cause", () => {
    expect(errorWithCause("NETWORK_ERROR", cause)._unsafeUnwrapErr()).toEqual({
      kind: "NETWORK_ERROR",
      cause,
    });
  });
});

describe("errorWithCauseAsync", () => {
  it("resolves to an Err holding the kind and its cause", async () => {
    const result = await errorWithCauseAsync("NETWORK_ERROR", cause);

    expect(result._unsafeUnwrapErr()).toEqual({ kind: "NETWORK_ERROR", cause });
  });
});
