import { expect, test } from "vitest";
import { cn } from "./utils";

test("cn joins classes and the last conflicting Tailwind class wins", () => {
  expect(cn("px-2 text-sm", false && "hidden", "px-4")).toBe("text-sm px-4");
});
