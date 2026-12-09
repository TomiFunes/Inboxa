import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import type { ProcessingState } from "./actions";
import { ProcessButton } from "./process-button";

const { processNow } = textsFor("en");

function renderButton(action: () => Promise<ProcessingState>) {
  render(
    <ProcessButton
      action={action}
      text={processNow.button}
      processingText={processNow.processing}
      reconnectNotice={<p>reconnect notice</p>}
    />,
  );
}

const button = () => screen.getByRole<HTMLButtonElement>("button");

describe("ProcessButton", () => {
  it("shows the button text", () => {
    renderButton(vi.fn());
    expect(button().textContent).toBe("Process now");
    expect(button().disabled).toBe(false);
  });

  it("while running, it is disabled with the processing text", async () => {
    let finish!: (status: ProcessingState) => void;
    renderButton(() => new Promise((resolve) => (finish = resolve)));

    fireEvent.click(button());

    await waitFor(() => expect(button().textContent).toBe("Processing…"));
    expect(button().disabled).toBe(true);
    finish({ status: "ok", message: "listo" });
    await waitFor(() => expect(button().disabled).toBe(false));
  });

  it("with ok, shows the message", async () => {
    renderButton(async () => ({ status: "ok", message: "Sorted 2 emails: 2 FYI" }));
    fireEvent.click(button());
    await screen.findByText("Sorted 2 emails: 2 FYI");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("with error, shows the text as an alert", async () => {
    renderButton(async () => ({ status: "error", message: "Something failed" }));
    fireEvent.click(button());
    expect((await screen.findByRole("alert")).textContent).toBe("Something failed");
  });

  it("with reconnect, shows the reconnect notice", async () => {
    renderButton(async () => ({ status: "reconnect" }));
    fireEvent.click(button());
    await screen.findByText("reconnect notice");
  });

  it("works with the Spanish texts", () => {
    const es = textsFor("es").processNow;
    render(
      <ProcessButton
        action={vi.fn()}
        text={es.button}
        processingText={es.processing}
        reconnectNotice={null}
      />,
    );
    expect(button().textContent).toBe("Procesar ahora");
  });
});
