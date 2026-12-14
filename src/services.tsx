import { createContext, use } from "react";
import type { Storage } from "#src/storage/storage";

/** Provides the storage module the app root built. Read it with `useStorage()`. */
export const StorageContext = createContext<Storage | null>(null);

/** The storage module, for UI code. Never build one at the call site. */
export function useStorage() {
  const storage = use(StorageContext);
  if (storage === null) {
    throw new Error("useStorage() was called outside the app root.");
  }
  return storage;
}
