import { describe, expect, test } from "vitest";
import type { Confidence } from "@/lib/ai/classifier";
import type { FolderKey } from "@/lib/processing/folders";
import type { RunMail } from "@/lib/processing/process-inbox";
import { buildSummaryContent, localDate, senderName } from "./content";

const mail = (
  mailId: string,
  folder: FolderKey | null,
  confidence: Confidence,
  sender = "Ana López <ana@x.com>",
): RunMail => ({
  mailId,
  sender,
  subject: `Asunto ${mailId}`,
  folder,
  confidence,
  ask: `Pide ${mailId}`,
  deadline: null,
  link: `https://mail.test/${mailId}`,
});

describe("buildSummaryContent", () => {
  test("action required goes to its section with any confidence", () => {
    const c = buildSummaryContent([mail("a", "action_required", "low")]);
    expect(c.actionRequired.map((l) => l.mailId)).toEqual(["a"]);
    expect(c.uncertain).toEqual([]);
  });

  test("to reply goes to its section with any confidence", () => {
    const c = buildSummaryContent([mail("a", "to_reply", "medium")]);
    expect(c.toReply.map((l) => l.mailId)).toEqual(["a"]);
  });

  test("what was sorted with high confidence is counted by folder", () => {
    const c = buildSummaryContent([
      mail("a", "notifications", "high"),
      mail("b", "notifications", "high"),
      mail("c", "newsletters", "high"),
    ]);
    expect(c.sorted).toEqual({ notifications: 2, newsletters: 1 });
    expect(c.uncertain).toEqual([]);
  });

  test("without high confidence or without a folder it goes to uncertain", () => {
    const c = buildSummaryContent([mail("a", "fyi", "medium"), mail("b", null, "low")]);
    expect(c.uncertain.map((l) => l.mailId)).toEqual(["a", "b"]);
    expect(c.sorted).toEqual({});
  });

  test("each line has the sender's name and the email's data", () => {
    const [line] = buildSummaryContent([mail("a", "action_required", "high")]).actionRequired;
    expect(line).toEqual({
      mailId: "a",
      sender: "Ana López",
      subject: "Asunto a",
      ask: "Pide a",
      deadline: null,
      folder: "action_required",
      link: "https://mail.test/a",
    });
  });
});

describe("senderName", () => {
  test.each([
    ["Ana López <ana@x.com>", "Ana López"],
    ['"Banco" <no@b.com>', "Banco"],
    ["ana@x.com", "ana@x.com"],
    ["<ana@x.com>", "ana@x.com"],
  ])("%s → %s", (from, name) => {
    expect(senderName(from)).toBe(name);
  });
});

describe("localDate", () => {
  test("uses the user's local day, not the UTC one", () => {
    // 02:30 UTC on the 9th = 23:30 on the 8th in Buenos Aires.
    expect(localDate(new Date("2026-12-09T02:30:00Z"), "America/Argentina/Buenos_Aires")).toBe(
      "2026-12-08",
    );
  });
});
