// The URL builders. A component never writes a URL as a string literal: it calls one of these.

/** The Library, the app's home. */
export const libraryUrl = () => "/";

/** The Player for one Project. */
export const playUrl = (projectId: string) => `/play/${encodeURIComponent(projectId)}`;
