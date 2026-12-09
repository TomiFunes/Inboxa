import { dateLocale, type Language } from "@/lib/i18n/languages";
import { textsFor } from "@/lib/i18n/texts";
import { DEFAULT_FOLDERS } from "@/lib/processing/folders";
import type { SummaryContent, SummaryLine } from "./store";
import { escapeHtml } from "./html";

export type BuiltSummary = { subject: string; text: string; html: string };

/** Nombre de la etiqueta de Gmail donde quedan los resúmenes. */
export function summariesLabelName(language: Language): string {
  return `Inboxa/${textsFor(language).summary.label}`;
}

/** "8 dic" / "Dec 8". `fecha` ya es el día local: se formatea sin zona. */
export function shortDate(date: string, language: Language): string {
  return new Intl.DateTimeFormat(dateLocale(language), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

/** "Ana López — aprobar el presupuesto (viernes)". Si no pide nada, el asunto. */
export function lineText(line: SummaryLine): string {
  const asks = line.ask || line.subject;
  const deadline = line.deadline ? ` (${line.deadline})` : "";
  return `${line.sender} — ${asks}${deadline}`;
}

/** "14 Notificaciones · 9 Newsletters", en el orden de las carpetas. */
export function sortedText(content: SummaryContent, language: Language): string {
  const names = textsFor(language).folders;
  return DEFAULT_FOLDERS.filter((c) => content.sorted[c.key])
    .map((c) => `${content.sorted[c.key]} ${names[c.key]}`)
    .join(" · ");
}

type Section = { title: string; lines: SummaryLine[] } | { title: string; summary: string };

/** Las secciones con contenido, en orden. Si no hay nada urgente, lo dice. */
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

/** Arma el mail del resumen: asunto, versión en texto y versión en HTML. */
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

  // Estilos en línea: algunos clientes de correo ignoran <style>.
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
