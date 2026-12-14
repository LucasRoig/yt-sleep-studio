import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "#src/app-root.test-support";
import { createFakeStorage } from "#src/storage/storage.fake";

describe("ConnectDevice", () => {
  it("shows a rejected token in the form", async () => {
    const storage = createFakeStorage(undefined, { connected: false });
    storage.failWith("connect", { kind: "TOKEN_REJECTED" });
    const { user } = renderApp({ storage });

    const setup = await screen.findByRole("region", { name: "Connect this device" });
    await user.type(within(setup).getByLabelText("Token"), "github_pat_wrong");
    await user.type(within(setup).getByRole("textbox", { name: "Data repo" }), "me/sleep-data");
    await user.click(within(setup).getByRole("button", { name: "Connect" }));

    const error = await within(setup).findByRole("alert");
    expect(error.textContent).toContain("Token rejected");
    expect(storage.connectedRepo()).toBeUndefined();
    expect(
      screen.queryByRole("region", { name: /Notifications/ })?.textContent ?? "",
    ).not.toContain("TOKEN_REJECTED");
  });

  it("leaves the setup screen for the Library once connected", async () => {
    const storage = createFakeStorage(undefined, { connected: false });
    const { user } = renderApp({ storage });

    const setup = await screen.findByRole("region", { name: "Connect this device" });
    await user.type(within(setup).getByLabelText("Token"), "github_pat_good");
    await user.type(within(setup).getByRole("textbox", { name: "Data repo" }), "me/sleep-data");
    await user.click(within(setup).getByRole("button", { name: "Connect" }));

    expect(await screen.findByRole("heading", { name: "Library" })).toBeDefined();
    expect(screen.queryByRole("region", { name: "Connect this device" })).toBeNull();
    expect(storage.connectedRepo()).toEqual({ owner: "me", name: "sleep-data" });
  });
});
