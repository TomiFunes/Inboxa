import { dateLocale, type Language } from "@/lib/i18n/languages";
import { textsFor } from "@/lib/i18n/texts";
import { DEFAULT_FOLDERS } from "@/lib/processing/folders";
import type { SummaryContent, SummaryLine } from "./store";
import { escapeHtml } from "./html";

export type BuiltSummary = { subject: string; text: string; html: string };

/** Name of the Gmail label where the summaries go. */
export function summariesLabelName(language: Language): string {
  return `Inboxa/${textsFor(language).summary.label}`;
}

/** "8 dic" / "Dec 8". `date` is already the local day: formatted without a time zone. */
export function shortDate(date: string, language: Language): string {
  return new Intl.DateTimeFormat(dateLocale(language), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

/** "Ana López — approve the budget (Friday)". If it asks for nothing, the subject. */
export function lineText(line: SummaryLine): string {
  const asks = line.ask || line.subject;
  const deadline = line.deadline ? ` (${line.deadline})` : "";
  return `${line.sender} — ${asks}${deadline}`;
}

/** "14 Notifications · 9 Newsletters", in folder order. */
export function sortedText(content: SummaryContent, language: Language): string {
  return sortedParts(content, language).join(" · ");
}

/** "14 Notifications", one per folder with emails, in folder order. The caller joins them. */
export function sortedParts(content: SummaryContent, language: Language): string[] {
  const names = textsFor(language).folders;
  return DEFAULT_FOLDERS.filter((c) => content.sorted[c.key]).map(
    (c) => `${content.sorted[c.key]} ${names[c.key]}`,
  );
}

type Section = { title: string; lines: SummaryLine[] } | { title: string; summary: string };

/** The sections with content, in order. If there is nothing urgent, it says so. */
function sections(content: SummaryContent, language: Language): Section[] {
  const t = textsFor(language).summary;
  const result: Section[] = [];
  if (content.actionRequired.length > 0) {
    result.push({ title: t.actionRequired, lines: content.actionRequired });
  }
  if (content.toReply.length > 0) {
    result.push({ title: t.toReply, lines: content.toReply });
  }
  const sorted = sortedText(content, language);
  if (sorted) result.push({ title: t.sorted, summary: sorted });
  if (content.uncertain.length > 0) {
    result.push({ title: t.uncertain, lines: content.uncertain });
  }
  return result;
}

/** Builds the summary email: subject, text version and HTML version. */
export function buildSummary(
  content: SummaryContent,
  language: Language,
  date: string,
): BuiltSummary {
  const t = textsFor(language).summary;
  const day = shortDate(date, language);
  const urgent = content.actionRequired.length;
  const subject = urgent > 0 ? t.subject(urgent, day) : t.subjectNothingUrgent(day);
  const nothingUrgent =
    content.actionRequired.length === 0 && content.toReply.length === 0;
  const parts = sections(content, language);

  const text = [
    ...(nothingUrgent ? [t.nothingUrgent, ""] : []),
    ...parts.flatMap((s) => [
      s.title,
      ...("lines" in s
        ? s.lines.flatMap((l) => [`• ${lineText(l)}`, `  ${l.link}`])
        : [s.summary]),
      "",
    ]),
  ].join("\n");

  // Inline styles: some mail clients ignore <style>.
  const titleStyle =
    "margin:24px 0 8px;font-size:13px;letter-spacing:.05em;text-transform:uppercase;color:#52525b;";
  const html = [
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#18181b;max-width:600px;">',
    ...(nothingUrgent ? [`<p style="margin:0 0 8px;">${escapeHtml(t.nothingUrgent)}</p>`] : []),
    ...parts.flatMap((s) => [
      `<h2 style="${titleStyle}">${escapeHtml(s.title)}</h2>`,
      "lines" in s
        ? `<ul style="margin:0;padding-left:20px;">${s.lines
            .map(
              (l) =>
                `<li style="margin:4px 0;">${escapeHtml(lineText(l))} <a href="${escapeHtml(l.link)}" style="color:#2563eb;">${escapeHtml(t.open)}</a></li>`,
            )
            .join("")}</ul>`
        : `<p style="margin:0;">${escapeHtml(s.summary)}</p>`,
    ]),
    "</div>",
  ].join("\n");

  return { subject, text, html };
}
