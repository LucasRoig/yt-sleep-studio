import { ok, ResultAsync } from "neverthrow";
import { describe, expect, it } from "vitest";
import { asResult } from "#src/results/merge-result";
import { simpleError } from "#src/results/simple-error";

function loadLevel(found: boolean) {
  if (!found) {
    return simpleError("PROJECT_NOT_FOUND");
  }
  return ok(0.4);
}

describe("asResult", () => {
  it("lets an inferred union of branches back a ResultAsync, keeping each branch", async () => {
    const found = await new ResultAsync(Promise.resolve(loadLevel(true)).then(asResult));
    const missing = await new ResultAsync(Promise.resolve(loadLevel(false)).then(asResult));

    expect(found._unsafeUnwrap()).toBe(0.4);
    expect(missing._unsafeUnwrapErr().kind).toBe("PROJECT_NOT_FOUND");
  });
});
