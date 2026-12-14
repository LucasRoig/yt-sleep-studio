import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom lays nothing out, so it has no scrollIntoView. FormRoot scrolls to the first invalid field.
Element.prototype.scrollIntoView = () => undefined;

afterEach(() => {
  cleanup();
});
