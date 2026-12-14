import { createContext, use } from "react";
import type { Storage } from "#src/storage/storage";
import type { YouTube } from "#src/youtube/youtube";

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

/** Provides the YouTube module the app root built. Read it with `useYouTube()`. */
export const YouTubeContext = createContext<YouTube | null>(null);

/** The YouTube module, for UI code. Never build one at the call site. */
export function useYouTube() {
  const youtube = use(YouTubeContext);
  if (youtube === null) {
    throw new Error("useYouTube() was called outside the app root.");
  }
  return youtube;
}
