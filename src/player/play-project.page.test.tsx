import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "#src/app-root.test-support";
import { createFakeStorage } from "#src/storage/storage.fake";

const projectId = "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84";

describe("the Player", () => {
  it("goes back to the Library", async () => {
    const { user } = renderApp({
      storage: createFakeStorage({
        [projectId]: {
          formatVersion: 1,
          id: projectId,
          title: "Ocean waves",
          videoId: "bn9F19Hi1Lk",
          edits: [],
        },
      }),
    });
    await user.click(await screen.findByRole("link", { name: "Ocean waves" }));
    await screen.findByRole("heading", { name: "Ocean waves" });

    await user.click(screen.getByRole("link", { name: "Back to Library" }));

    expect(await screen.findByRole("heading", { name: "Library" })).toBeDefined();
  });
});
