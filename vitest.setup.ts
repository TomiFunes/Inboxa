import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Unmounts what was rendered after each test so they do not mix with each other.
// Testing Library does it on its own when Vitest uses globals; we do not use them here,
// so we register it by hand.
afterEach(() => {
  cleanup();
});
