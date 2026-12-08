// Arma un mail en formato MIME (RFC 5322 / 2045), que es lo que pide Gmail
// para insertar un mensaje. Funciones puras: se testean sin red.

const FIN_DE_LINEA = "\r\n";
const LARGO_MAXIMO_LINEA = 76;

/** Asunto apto para un encabezado: si no es ASCII, va como "encoded word" (RFC 2047). */
export function codificarAsunto(asunto: string): string {
  // eslint-disable-next-line no-control-regex
  if (/^[\x20-\x7e]*$/.test(asunto)) return asunto;
  return `=?UTF-8?B?${Buffer.from(asunto, "utf8").toString("base64")}?=`;
}

/** Texto en base64, cortado en líneas de 76 caracteres como pide MIME. */
function enBase64(texto: string): string {
  const base64 = Buffer.from(texto, "utf8").toString("base64");
  const lineas: string[] = [];
  for (let i = 0; i < base64.length; i += LARGO_MAXIMO_LINEA) {
    lineas.push(base64.slice(i, i + LARGO_MAXIMO_LINEA));
  }
  return lineas.join(FIN_DE_LINEA);
}

/**
 * Mail con versión en texto plano y en HTML (multipart/alternative): cada
 * cliente muestra la que sabe mostrar. Remitente y destinatario son el propio
 * usuario, con el nombre "Inboxa": el mail se inserta, nunca se envía.
 */
export function armarMime(mail: {
  de: string;
  para: string;
  asunto: string;
  texto: string;
  html: string;
  fecha: Date;
}): string {
  const boundary = `inboxa-${crypto.randomUUID().slice(0, 8)}`;
  const parte = (tipo: string, contenido: string) =>
    [
      `--${boundary}`,
      `Content-Type: ${tipo}; charset=UTF-8`,
      "Content-Transfer-Encoding: base64",
      "",
      enBase64(contenido),
    ].join(FIN_DE_LINEA);

  return [
    `From: Inboxa <${mail.de}>`,
    `To: Inboxa <${mail.para}>`,
    `Subject: ${codificarAsunto(mail.asunto)}`,
    `Date: ${mail.fecha.toUTCString()}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    parte("text/plain", mail.texto),
    parte("text/html", mail.html),
    `--${boundary}--`,
    "",
  ].join(FIN_DE_LINEA);
}
