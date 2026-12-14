import { MutationObserver } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createQueryClient } from "#src/app-root";
import { ResultError } from "#src/results/or-throw";
import { Notifications } from "#src/shell/notifications";

const failWith = (kind: string) => async () => {
  throw new ResultError({ kind });
};

async function runMutation(
  queryClient: ReturnType<typeof createQueryClient>,
  kind: string,
  meta?: { errorDisplay?: "form" },
) {
  const observer = new MutationObserver(queryClient, { mutationFn: failWith(kind), meta });
  await act(() => observer.mutate().catch(() => undefined));
}

describe("createQueryClient", () => {
  it("notifies a failed write once, with its error code", async () => {
    render(<Notifications />);
    const queryClient = createQueryClient();

    await runMutation(queryClient, "RATE_LIMITED");
    await runMutation(queryClient, "RATE_LIMITED");

    expect(await screen.findAllByText(/RATE_LIMITED/)).toHaveLength(1);
  });

  it("leaves a failed write to its form when it shows errors in the form", async () => {
    render(<Notifications />);
    const queryClient = createQueryClient();

    await runMutation(queryClient, "TOKEN_REJECTED", { errorDisplay: "form" });
    await runMutation(queryClient, "NETWORK_ERROR");

    await screen.findByText(/NETWORK_ERROR/);
    expect(screen.queryByText(/TOKEN_REJECTED/)).toBeNull();
  });

  it("notifies a failed refresh, but leaves a failed first load to the error element", async () => {
    render(<Notifications />);
    const queryClient = createQueryClient();
    queryClient.setQueryData(["library"], { projects: [] });

    await act(async () => {
      await queryClient
        .fetchQuery({ queryKey: ["first"], queryFn: failWith("OFFLINE") })
        .catch(() => undefined);
      await queryClient
        .fetchQuery({ queryKey: ["library"], queryFn: failWith("NETWORK_ERROR"), staleTime: 0 })
        .catch(() => undefined);
    });

    await screen.findByText(/NETWORK_ERROR/);
    expect(screen.queryByText(/OFFLINE/)).toBeNull();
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

    await screen.findByText(/UNEXPECTED_ERROR/);
  });
});
