import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { DEFAULT_FOLDERS } from "@/lib/processing/folders";
import type { FolderSetting } from "@/lib/processing/store";
import type { FolderFormState } from "./folder-actions";
import { FoldersView } from "./folders-view";

const en = textsFor("en");
const defaults: FolderSetting[] = DEFAULT_FOLDERS.map((d) => ({
  key: d.key,
  active: true,
  staysInInbox: d.staysInInbox,
}));

const renderView = (settings = defaults, texts = en, save = vi.fn()) =>
  render(<FoldersView settings={settings} texts={texts} save={save} />);

const rowOf = (name: string) => screen.getByRole("group", { name });

describe("FoldersView", () => {
  test("one row per folder, with its translated name", () => {
    renderView();
    expect(screen.getByRole("region", { name: en.folderSettings.title })).toBeDefined();
    for (const d of DEFAULT_FOLDERS) expect(rowOf(en.folders[d.key])).toBeDefined();
  });

  test("the boxes reflect the settings", () => {
    renderView(defaults.map((s) => (s.key === "newsletters" ? { ...s, active: false } : s)));
    const personal = rowOf(en.folders.personal);
    expect((within(personal).getByLabelText(en.folderSettings.use) as HTMLInputElement).checked).toBe(true);
    expect((within(personal).getByLabelText(en.folderSettings.keepInInbox) as HTMLInputElement).checked).toBe(true);
    const news = rowOf(en.folders.newsletters);
    expect((within(news).getByLabelText(en.folderSettings.use) as HTMLInputElement).checked).toBe(false);
    expect(within(news).getByText(en.folderSettings.offNote)).toBeDefined();
  });

  test("turning a folder off disables its keep-in-the-inbox box and keeps its value", () => {
    const { container } = renderView();
    const personal = rowOf(en.folders.personal);
    fireEvent.click(within(personal).getByLabelText(en.folderSettings.use));
    const keep = within(personal).getByLabelText(en.folderSettings.keepInInbox) as HTMLInputElement;
    expect(keep.disabled).toBe(true);
    expect(within(personal).getByText(en.folderSettings.offNote)).toBeDefined();
    // A disabled box is not posted: a hidden field carries its value.
    const form = container.querySelector("form")!;
    expect(new FormData(form).get("inbox:personal")).toBe("on");
    expect(new FormData(form).get("active:personal")).toBeNull();
  });

  test("after saving, the boxes still show what was saved", async () => {
    const save = vi.fn<(previous: FolderFormState, form: FormData) => Promise<FolderFormState>>(
      async () => ({ status: "ok" }),
    );
    renderView(defaults, en, save);
    const news = rowOf(en.folders.newsletters);
    fireEvent.click(within(news).getByLabelText(en.folderSettings.use));
    fireEvent.click(screen.getByRole("button", { name: en.folderSettings.save }));
    await screen.findByText(en.folderSettings.saved);
    expect((within(news).getByLabelText(en.folderSettings.use) as HTMLInputElement).checked).toBe(false);
    const posted = save.mock.calls[0][1];
    expect(posted.get("active:newsletters")).toBeNull();
    expect(posted.get("active:fyi")).toBe("on");
  });

  test("the keep box posts what the user picked, even once disabled", () => {
    const { container } = renderView();
    const fyi = rowOf(en.folders.fyi);
    fireEvent.click(within(fyi).getByLabelText(en.folderSettings.keepInInbox));
    fireEvent.click(within(fyi).getByLabelText(en.folderSettings.use));
    const form = container.querySelector("form")!;
    expect(new FormData(form).get("inbox:fyi")).toBe("on");
  });

  test("in Spanish", () => {
    renderView(defaults, textsFor("es"));
    expect(screen.getByRole("region", { name: "Carpetas" })).toBeDefined();
    expect(within(rowOf("Personal")).getByLabelText("Usar esta carpeta")).toBeDefined();
  });
});
