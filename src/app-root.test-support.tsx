import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { onTestFinished } from "vitest";
import { AppRoot, createQueryClient } from "#src/app-root";
import { createRouter } from "#src/router";
import { createFakeStorage } from "#src/storage/storage.fake";

/**
 * Renders the whole app through its real root, on the fake storage module, starting at `#/`. Returns
 * the fake for seeding and assertions, and a user-event instance. Cleans up after the test.
 */
export function renderApp({ storage = createFakeStorage() } = {}) {
  window.location.hash = "";
  const queryClient = createQueryClient();
  const router = createRouter(queryClient, storage);
  render(<AppRoot queryClient={queryClient} storage={storage} router={router} />);
  onTestFinished(() => {
    router.dispose();
    queryClient.clear();
    // Sonner keeps its toasts in module state, which a new Toaster replays.
    toast.dismiss();
  });
  return { storage, user: userEvent.setup() };
}
