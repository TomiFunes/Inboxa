import { localeDeFechas, type Idioma } from "@/lib/idioma/idiomas";
import { textosDe } from "@/lib/idioma/textos";
import { CARPETAS_POR_DEFECTO } from "@/lib/procesamiento/carpetas";
import type { ContenidoResumen, LineaResumen } from "./almacen";
import { escaparHtml } from "./html";

export type ResumenArmado = { asunto: string; texto: string; html: string };

/** Nombre de la etiqueta de Gmail donde quedan los resúmenes. */
export function nombreEtiquetaResumenes(idioma: Idioma): string {
  return `Inboxa/${textosDe(idioma).resumen.etiqueta}`;
}

/** "8 dic" / "Dec 8". `fecha` ya es el día local: se formatea sin zona. */
export function fechaCorta(fecha: string, idioma: Idioma): string {
  return new Intl.DateTimeFormat(localeDeFechas(idioma), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${fecha}T12:00:00Z`));
}

/** "Ana López — aprobar el presupuesto (viernes)". Si no pide nada, el asunto. */
export function textoDeLinea(linea: LineaResumen): string {
  const pide = linea.quePide || linea.asunto;
  const plazo = linea.plazo ? ` (${linea.plazo})` : "";
  return `${linea.remitente} — ${pide}${plazo}`;
}

/** "14 Notificaciones · 9 Newsletters", en el orden de las carpetas. */
export function textoDeOrdenados(contenido: ContenidoResumen, idioma: Idioma): string {
  const nombres = textosDe(idioma).carpetas;
  return CARPETAS_POR_DEFECTO.filter((c) => contenido.ordenados[c.clave])
    .map((c) => `${contenido.ordenados[c.clave]} ${nombres[c.clave]}`)
    .join(" · ");
}

type Seccion = { titulo: string; lineas: LineaResumen[] } | { titulo: string; resumen: string };

/** Las secciones con contenido, en orden. Si no hay nada urgente, lo dice. */
function secciones(contenido: ContenidoResumen, idioma: Idioma): Seccion[] {
  const t = textosDe(idioma).resumen;
  const resultado: Seccion[] = [];
  if (contenido.requiereAccion.length > 0) {
    resultado.push({ titulo: t.requiereAccion, lineas: contenido.requiereAccion });
  }
  if (contenido.porResponder.length > 0) {
    resultado.push({ titulo: t.porResponder, lineas: contenido.porResponder });
  }
  const ordenados = textoDeOrdenados(contenido, idioma);
  if (ordenados) resultado.push({ titulo: t.ordenados, resumen: ordenados });
  if (contenido.dudosos.length > 0) {
    resultado.push({ titulo: t.dudosos, lineas: contenido.dudosos });
  }
  return resultado;
}

/** Arma el mail del resumen: asunto, versión en texto y versión en HTML. */
export function armarResumen(
  contenido: ContenidoResumen,
  idioma: Idioma,
  fecha: string,
): ResumenArmado {
  const t = textosDe(idioma).resumen;
  const dia = fechaCorta(fecha, idioma);
  const urgentes = contenido.requiereAccion.length;
  const asunto = urgentes > 0 ? t.asunto(urgentes, dia) : t.asuntoSinUrgentes(dia);
  const nadaUrgente =
    contenido.requiereAccion.length === 0 && contenido.porResponder.length === 0;
  const partes = secciones(contenido, idioma);

  const texto = [
    ...(nadaUrgente ? [t.nadaUrgente, ""] : []),
    ...partes.flatMap((s) => [
      s.titulo,
      ...("lineas" in s
        ? s.lineas.flatMap((l) => [`• ${textoDeLinea(l)}`, `  ${l.enlace}`])
        : [s.resumen]),
      "",
    ]),
  ].join("\n");

  // Estilos en línea: algunos clientes de correo ignoran <style>.
  const estiloTitulo =
    "margin:24px 0 8px;font-size:13px;letter-spacing:.05em;text-transform:uppercase;color:#52525b;";
  const html = [
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#18181b;max-width:600px;">',
    ...(nadaUrgente ? [`<p style="margin:0 0 8px;">${escaparHtml(t.nadaUrgente)}</p>`] : []),
    ...partes.flatMap((s) => [
      `<h2 style="${estiloTitulo}">${escaparHtml(s.titulo)}</h2>`,
      "lineas" in s
        ? `<ul style="margin:0;padding-left:20px;">${s.lineas
            .map(
              (l) =>
                `<li style="margin:4px 0;">${escaparHtml(textoDeLinea(l))} <a href="${escaparHtml(l.enlace)}" style="color:#2563eb;">${escaparHtml(t.abrir)}</a></li>`,
            )
            .join("")}</ul>`
        : `<p style="margin:0;">${escaparHtml(s.resumen)}</p>`,
    ]),
    "</div>",
  ].join("\n");

  return { asunto, texto, html };
}
