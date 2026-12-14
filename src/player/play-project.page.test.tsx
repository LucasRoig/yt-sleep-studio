import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "#src/app-root.test-support";
import { createFakeStorage } from "#src/storage/storage.fake";
import { createFakeYouTube } from "#src/youtube/youtube.fake";

const projectId = "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84";

const oceanWaves = (edits: unknown[] = []) =>
  createFakeStorage({
    [projectId]: {
      formatVersion: 1,
      id: projectId,
      title: "Ocean waves",
      videoId: "bn9F19Hi1Lk",
      edits,
    },
  });

/** Renders the app and opens the Ocean waves Project in the Player. */
async function openOceanWaves(youtube = createFakeYouTube(), edits: unknown[] = []) {
  const app = renderApp({ storage: oceanWaves(edits), youtube });
  await app.user.click(await screen.findByRole("link", { name: "Ocean waves" }));
  await screen.findByRole("heading", { name: "Ocean waves" });
  return app;
}

describe("the Player", () => {
  it("plays the Project's Source video in the Embedded player", async () => {
    const { youtube } = await openOceanWaves();

    const player = await screen.findByRole("region", { name: "Embedded player" });

    expect(player.dataset.videoId).toBe("bn9F19Hi1Lk");
    expect(youtube.mountedPlayers()).toEqual(["bn9F19Hi1Lk"]);
  });

  it("skips the Project's Cuts, starting with one at 0:00", async () => {
    const { youtube } = await openOceanWaves(createFakeYouTube(), [
      { kind: "cut", startMs: 0, endMs: 42_000 },
    ]);
    await screen.findByRole("region", { name: "Embedded player" });

    await waitFor(() => expect(youtube.playerOf("bn9F19Hi1Lk")?.seeks()).toEqual([42_000]));
  });

  it("destroys the Embedded player when the user leaves", async () => {
    const { user, youtube } = await openOceanWaves();
    await screen.findByRole("region", { name: "Embedded player" });

    await user.click(screen.getByRole("link", { name: "Back to Library" }));
    await screen.findByRole("heading", { name: "Library" });

    expect(youtube.mountedPlayers()).toEqual([]);
  });

  it("says why the Embedded player couldn't load, and keeps the Title", async () => {
    const youtube = createFakeYouTube();
    youtube.failWith("mountPlayer", { kind: "NETWORK_ERROR" });

    await openOceanWaves(youtube);

    expect(await screen.findByText(/NETWORK_ERROR/)).toBeDefined();
    expect(screen.queryByRole("region", { name: "Embedded player" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Ocean waves" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Back to Library" })).toBeDefined();
  });

  it("goes back to the Library", async () => {
    const { user } = await openOceanWaves();

    await user.click(screen.getByRole("link", { name: "Back to Library" }));

    expect(await screen.findByRole("heading", { name: "Library" })).toBeDefined();
  });
});
