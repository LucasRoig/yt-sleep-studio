import { describe, expect, it } from "vitest";
import { simpleError, simpleErrorAsync } from "#src/results/simple-error";

describe("simpleError", () => {
  it("is an Err holding the kind and no cause", () => {
    expect(simpleError("PROJECT_NOT_FOUND")._unsafeUnwrapErr()).toEqual({
      kind: "PROJECT_NOT_FOUND",
      cause: undefined,
    });
  });
});

describe("simpleErrorAsync", () => {
  it("resolves to an Err holding the kind and no cause", async () => {
    const result = await simpleErrorAsync("PROJECT_NOT_FOUND");

    expect(result._unsafeUnwrapErr()).toEqual({ kind: "PROJECT_NOT_FOUND", cause: undefined });
  });
});
