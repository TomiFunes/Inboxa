import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button, buttonVariants } from "./button";
import { Notice } from "./notice";

describe("Button", () => {
  test("is type=button by default and keeps an explicit submit", () => {
    render(
      <>
        <Button>A</Button>
        <Button type="submit">B</Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "A" }).getAttribute("type")).toBe("button");
    expect(screen.getByRole("button", { name: "B" }).getAttribute("type")).toBe("submit");
  });

  test("secondary has a border and a custom class wins a conflict", () => {
    expect(buttonVariants({ variant: "secondary" })).toContain("border");
    render(<Button className="px-9">C</Button>);
    const className = screen.getByRole("button", { name: "C" }).className;
    expect(className).toContain("px-9");
    expect(className).not.toMatch(/\bpx-4\b/);
  });
});

describe("Notice", () => {
  test.each([
    ["error", "alert"],
    ["warning", "status"],
    ["info", "status"],
    ["success", "status"],
  ] as const)("%s has role %s", (tone, role) => {
    render(<Notice tone={tone}>Hi</Notice>);
    expect(screen.getByRole(role).textContent).toBe("Hi");
  });
});
