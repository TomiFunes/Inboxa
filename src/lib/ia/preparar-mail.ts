import type { Mail } from "@/lib/correo/tipos";

/** Lo único que la IA ve de un mail: sin extracto, carpetas ni IDs. */
export type MailParaIA = { de: string; asunto: string; fecha: Date; cuerpo: string };

/**
 * Tope del cuerpo que se manda a la IA. Clasificar no necesita el mail entero
 * y cada carácter cuesta tokens.
 */
export const LARGO_MAXIMO_CUERPO = 4000;

const SIN_TEXTO = "(sin texto)";
const MARCA_RECORTADO = "\n[…recortado]";

/**
 * Líneas donde empieza el mensaje anterior citado o la firma: desde ahí, todo
 * se descarta. Cada una se prueba contra una línea sola.
 */
const MARCADORES_DE_CORTE: RegExp[] = [
  // "El lun, 1 dic 2026 a las 10:00, Ana <a@x.com> escribió:"
  /^El .+ escribió:\s*$/,
  // "On Mon, Dec 1, 2026 at 10:00 AM Ana <a@x.com> wrote:"
  /^On .+ wrote:\s*$/,
  // "-----Original Message-----" (Outlook) o "-----Mensaje original-----"
  /^-{2,}\s*(Original Message|Mensaje original)\s*-{2,}\s*$/i,
  // "-- " (firma estándar: dos guiones y un espacio, solos en la línea)
  /^-- ?$/,
];

// Encabezado de Outlook al responder: "De: Ana <a@x.com>" y abajo
// "Enviado: lunes, 1 de diciembre de 2026 10:00" (o "From:" / "Sent:").
const ENCABEZADO_DE = /^(De|From):\s/;
const ENCABEZADO_ENVIADO = /^(Enviado|Sent):\s/;

// "> Hola" (línea citada)
const LINEA_CITADA = /^\s*>/;

/** Deja solo lo que el remitente escribió en este mail, con un tope de largo. */
export function prepararMail(mail: Mail): MailParaIA {
  return {
    de: mail.de,
    asunto: mail.asunto,
    fecha: mail.fecha,
    cuerpo: recortar(sinCitas(hastaElPrimerCorte(mail.cuerpoTexto)).trim()),
  };
}

function hastaElPrimerCorte(texto: string): string {
  const lineas = texto.split(/\r?\n/);
  const corte = lineas.findIndex(
    (linea, i) =>
      MARCADORES_DE_CORTE.some((marcador) => marcador.test(linea)) ||
      (ENCABEZADO_DE.test(linea) && ENCABEZADO_ENVIADO.test(lineas[i + 1] ?? "")),
  );
  return (corte === -1 ? lineas : lineas.slice(0, corte)).join("\n");
}

function sinCitas(texto: string): string {
  return texto
    .split("\n")
    .filter((linea) => !LINEA_CITADA.test(linea))
    .join("\n");
}

function recortar(texto: string): string {
  if (texto === "") return SIN_TEXTO;
  if (texto.length <= LARGO_MAXIMO_CUERPO) return texto;
  return texto.slice(0, LARGO_MAXIMO_CUERPO) + MARCA_RECORTADO;
}
