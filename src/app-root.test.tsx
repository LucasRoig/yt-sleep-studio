import { type MutationMeta, MutationObserver } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, it } from "vitest";
import { createQueryClient } from "#src/app-root";
import { ResultError } from "#src/results/or-throw";
import { Notifications } from "#src/shell/notifications";

const throwResultError = (kind: string) => async () => {
  throw new ResultError({ kind });
};

async function runFailingMutation(
  queryClient: ReturnType<typeof createQueryClient>,
  kind: string,
  meta?: MutationMeta,
) {
  const observer = new MutationObserver(queryClient, { mutationFn: throwResultError(kind), meta });
  await act(() => observer.mutate().catch(() => undefined));
}

/** The notifications shown, once at least one is. */
async function findNotifications() {
  const region = screen.getByRole("region", { name: /Notifications/ });
  return within(region).findAllByRole("listitem");
}

// Sonner keeps its toasts in module state, which a new Toaster replays: dismiss them all.
afterEach(() => {
  toast.dismiss();
});

describe("createQueryClient", () => {
  it("notifies a failed write once, with its error code", async () => {
    render(<Notifications />);
    const queryClient = createQueryClient();

    await runFailingMutation(queryClient, "RATE_LIMITED");
    await runFailingMutation(queryClient, "RATE_LIMITED");

    const notifications = await findNotifications();
    expect(notifications).toHaveLength(1);
    expect(notifications[0]?.textContent).toContain("Error code: RATE_LIMITED");
  });

  it("leaves a failed write to its form when it shows errors in the form", async () => {
    render(<Notifications />);
    const queryClient = createQueryClient();

    await runFailingMutation(queryClient, "TOKEN_REJECTED", { errorDisplay: "form" });
    await runFailingMutation(queryClient, "NETWORK_ERROR");

    const notifications = await findNotifications();
    expect(notifications).toHaveLength(1);
    expect(notifications[0]?.textContent).toContain("Error code: NETWORK_ERROR");
  });

  it("notifies a failed refresh, but leaves a failed first load to the error element", async () => {
    render(<Notifications />);
    const queryClient = createQueryClient();
    queryClient.setQueryData(["library"], { projects: [] });

    await act(async () => {
      await queryClient
        .fetchQuery({ queryKey: ["first"], queryFn: throwResultError("OFFLINE") })
        .catch(() => undefined);
      await queryClient
        .fetchQuery({
          queryKey: ["library"],
          queryFn: throwResultError("NETWORK_ERROR"),
          staleTime: 0,
        })
        .catch(() => undefined);
    });

    const notifications = await findNotifications();
    expect(notifications).toHaveLength(1);
    expect(notifications[0]?.textContent).toContain("Error code: NETWORK_ERROR");
  });

  it("notifies an error that isn't a ResultError as an unexpected error", async () => {
    render(<Notifications />);
    const queryClient = createQueryClient();
    const observer = new MutationObserver(queryClient, {
      mutationFn: async () => {
        throw new TypeError("a bug");
      },
    });

    await act(() => observer.mutate().catch(() => undefined));

    const notifications = await findNotifications();
    expect(notifications[0]?.textContent).toContain("Error code: UNEXPECTED_ERROR");
  });
});
