import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router";
import type { createRouter } from "#src/router";
import { StorageContext, YouTubeContext } from "#src/services";
import { Notifications, notifyFailure } from "#src/shell/notifications";
import type { Storage } from "#src/storage/storage";
import type { YouTube } from "#src/youtube/youtube";

declare module "@tanstack/react-query" {
  interface Register {
    /** `"form"`: the mutation shows its errors in its form, so no notification. */
    mutationMeta: { errorDisplay?: "form" };
  }
}

/**
 * The app's one QueryClient. Reads never go stale by time and every successful write marks them
 * all stale. A failure nothing else handles shows one notification: a failed write, unless its
 * form shows it, and a failed refresh of data already shown. A failed first load goes to the
 * route's error element instead.
 */
export function createQueryClient() {
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: {
      queries: { staleTime: Number.POSITIVE_INFINITY, retry: false, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (query.state.data !== undefined) {
          notifyFailure(error);
        }
      },
    }),
    mutationCache: new MutationCache({
      onSuccess: () => queryClient.invalidateQueries(),
      onError: (error, _variables, _onMutateResult, mutation) => {
        if (mutation.meta?.errorDisplay !== "form") {
          notifyFailure(error);
        }
      },
    }),
  });
  return queryClient;
}

/**
 * The composition root: provides the QueryClient, the storage module, the YouTube module, the
 * router and the notifications. `main.tsx` builds the QueryClient and the router once and passes them in: built in
 * a `useState` initializer, `StrictMode` would create the router twice in dev and leave the
 * discarded one listening to the history.
 */
export function AppRoot({
  queryClient,
  storage,
  youtube,
  router,
}: {
  queryClient: QueryClient;
  storage: Storage;
  youtube: YouTube;
  router: ReturnType<typeof createRouter>;
}) {
  return (
    <QueryClientProvider client={queryClient}>
      <StorageContext value={storage}>
        <YouTubeContext value={youtube}>
          <RouterProvider router={router} />
          <Notifications />
        </YouTubeContext>
      </StorageContext>
    </QueryClientProvider>
  );
}
