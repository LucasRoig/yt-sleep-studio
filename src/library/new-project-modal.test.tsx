import { screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderApp } from "#src/app-root.test-support";
import { createFakeStorage } from "#src/storage/storage.fake";
import { createFakeYouTube } from "#src/youtube/youtube.fake";

vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Link: (props: { to: string; className?: string; children: ReactNode }) => (
    <a href={props.to} className={props.className}>
      {props.children}
    </a>
  ),
}));

const rainVideoId = "dQw4w9WgXcQ";
const oceanVideoId = "bn9F19Hi1Lk";

const projectFile = (id: string, title: string) => ({
  formatVersion: 1,
  id,
  title,
  videoId: oceanVideoId,
  edits: [],
});

/** Renders the app on the Library, opens New Project and returns the modal and its fields. */
async function openNewProject({
  storage = createFakeStorage({}),
  youtube = createFakeYouTube({
    [rainVideoId]: "Rain on a tin roof",
    [oceanVideoId]: "Ocean waves at night",
  }),
} = {}) {
  const app = renderApp({ storage, youtube });
  await app.user.click(await screen.findByRole("button", { name: "New Project" }));
  const modal = await screen.findByRole("dialog", { name: "New Project" });
  return {
    ...app,
    modal,
    video: within(modal).getByRole("textbox", { name: "Video" }),
    title: within(modal).getByRole("textbox", { name: "Title" }),
    create: within(modal).getByRole("button", { name: "Create" }),
  };
}

describe("NewProjectModal", () => {
  it("fills the Title from the pasted link and creates the Project, shown in the Library by Title", async () => {
    const storage = createFakeStorage({
      "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84": projectFile(
        "3f1c9a52-8d47-4e0b-9c1e-5b2a7d6f0e84",
        "Ocean waves",
      ),
      "b7e2c4d9-1a3f-4c58-9e0b-6d2f8a1c3e57": projectFile(
        "b7e2c4d9-1a3f-4c58-9e0b-6d2f8a1c3e57",
        "émission calme",
      ),
      "5a9c1e7f-2b4d-4f60-8c3a-0e1d7b9f2a46": projectFile(
        "5a9c1e7f-2b4d-4f60-8c3a-0e1d7b9f2a46",
        "brook sounds",
      ),
    });
    const { user, modal, video, title, create } = await openNewProject({ storage });

    await user.click(video);
    await user.paste(`https://youtu.be/${rainVideoId}?si=abc`);

    expect(await within(modal).findByText("Rain on a tin roof")).toBeDefined();
    expect((title as HTMLInputElement).value).toBe("Rain on a tin roof");
    await user.click(create);

    const notifications = await screen.findByRole("region", { name: /Notifications/ });
    expect(await within(notifications).findByText(/Rain on a tin roof/)).toBeDefined();
    expect(screen.queryByRole("dialog", { name: "New Project" })).toBeNull();
    const library = screen.getByRole("region", { name: "Library" });
    expect((await within(library).findAllByRole("link")).map((link) => link.textContent)).toEqual([
      "brook sounds",
      "émission calme",
      "Ocean waves",
      "Rain on a tin roof",
    ]);
    const created = (await storage.loadLibrary())
      ._unsafeUnwrap()
      .projects.find((project) => project.title === "Rain on a tin roof");
    expect(created).toEqual({
      id: expect.stringMatching(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      ),
      title: "Rain on a tin roof",
      videoId: rainVideoId,
      edits: [],
    });
  });

  it("overwrites an edited Title with the title of a later valid link", async () => {
    const { user, modal, video, title } = await openNewProject();

    await user.click(video);
    await user.paste(rainVideoId);
    await within(modal).findByText("Rain on a tin roof");
    await user.clear(title);
    await user.type(title, "My rain");
    await user.clear(video);
    await user.paste(`https://www.youtube.com/watch?v=${oceanVideoId}&t=42s`);

    await within(modal).findByText("Ocean waves at night");
    expect((title as HTMLInputElement).value).toBe("Ocean waves at night");
  });

  it("looks a typed id up once typing pauses", async () => {
    const { user, modal, video, title } = await openNewProject();

    await user.type(video, rainVideoId);

    expect(within(modal).getByText("Looking up…")).toBeDefined();
    await within(modal).findByText("Rain on a tin roof");
    expect((title as HTMLInputElement).value).toBe("Rain on a tin roof");
  });

  it("clears the previous video's title when the next one can't be looked up", async () => {
    const youtube = createFakeYouTube({ [rainVideoId]: "Rain on a tin roof" });
    const { user, modal, video, title } = await openNewProject({ youtube });

    await user.click(video);
    await user.paste(rainVideoId);
    await within(modal).findByText("Rain on a tin roof");
    youtube.failWith("lookUpVideo", { kind: "NETWORK_ERROR" });
    await user.clear(video);
    await user.paste(oceanVideoId);

    await within(modal).findByText(/Couldn't reach YouTube/);
    expect((title as HTMLInputElement).value).toBe("");
  });

  it("blocks Create for a video that doesn't exist or can't be embedded", async () => {
    const { user, modal, video, create } = await openNewProject({
      youtube: createFakeYouTube({}),
    });

    await user.click(video);
    await user.paste(rainVideoId);

    const error = await within(modal).findByRole("alert");
    expect(error.textContent).toContain("doesn't exist or can't be embedded");
    expect((create as HTMLButtonElement).disabled).toBe(true);
  });

  it("blocks Create while the input isn't a YouTube link", async () => {
    const { user, modal, video, create } = await openNewProject();

    await user.type(video, "https://vimeo.com/123");

    expect(await within(modal).findByText(/Not a YouTube link or video id/)).toBeDefined();
    expect((create as HTMLButtonElement).disabled).toBe(true);
  });

  it("lets the user type the Title when YouTube can't be reached", async () => {
    const storage = createFakeStorage({});
    const youtube = createFakeYouTube({});
    youtube.failWith("lookUpVideo", { kind: "NETWORK_ERROR" });
    const { user, modal, video, title, create } = await openNewProject({ storage, youtube });

    await user.click(video);
    await user.paste(rainVideoId);
    expect(await within(modal).findByText(/Couldn't reach YouTube/)).toBeDefined();
    await user.type(title, "  Typed rain  ");
    await user.click(create);

    await screen.findByRole("link", { name: "Typed rain" });
    expect((await storage.loadLibrary())._unsafeUnwrap().projects).toEqual([
      expect.objectContaining({ title: "Typed rain", videoId: rainVideoId }),
    ]);
  });

  it("refuses an empty Title", async () => {
    const storage = createFakeStorage({});
    const { user, modal, video, title, create } = await openNewProject({ storage });

    await user.click(video);
    await user.paste(rainVideoId);
    await within(modal).findByText("Rain on a tin roof");
    await user.clear(title);
    await user.type(title, "   ");
    await user.click(create);

    expect((await within(modal).findByRole("alert")).textContent).toContain("Enter a Title");
    expect((await storage.loadLibrary())._unsafeUnwrap().projects).toEqual([]);
  });

  it("shows 'token can't write' in the modal and keeps it open with its values", async () => {
    const storage = createFakeStorage({});
    storage.failWith("createProject", { kind: "TOKEN_CANT_WRITE" });
    const { user, modal, video, title, create } = await openNewProject({ storage });

    await user.click(video);
    await user.paste(rainVideoId);
    await within(modal).findByText("Rain on a tin roof");
    await user.click(create);

    expect((await within(modal).findByRole("alert")).textContent).toContain("can't write");
    expect(screen.getByRole("dialog", { name: "New Project" })).toBe(modal);
    expect((video as HTMLInputElement).value).toBe(rainVideoId);
    expect((title as HTMLInputElement).value).toBe("Rain on a tin roof");
    expect(
      screen.queryByRole("region", { name: /Notifications/ })?.textContent ?? "",
    ).not.toContain("TOKEN_CANT_WRITE");
  });
});
