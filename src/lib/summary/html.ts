const REEMPLAZOS: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Texto apto para meter en HTML (contenido o atributo). Todo lo que viene de
 * un mail lo escribió un tercero: sin esto, un asunto como `<a href=...>`
 * se convertiría en un enlace real dentro del resumen.
 */
export function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => REEMPLAZOS[c]);
}
