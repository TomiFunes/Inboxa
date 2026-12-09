const REPLACEMENTS: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Text fit to put in HTML (content or attribute). Everything that comes from
 * an email was written by a third party: without this, a subject like `<a href=...>`
 * would become a real link inside the summary.
 */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => REPLACEMENTS[c]);
}
