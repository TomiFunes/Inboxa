import { z } from "zod";
import type { Mail } from "@/lib/correo/tipos";
import { prepararMail } from "@/lib/ia/preparar-mail";
import { CARPETAS_POR_DEFECTO, type ClaveCarpeta } from "@/lib/procesamiento/carpetas";

/** Un mail tal como lo ve la IA, más la carpeta que el usuario dice que corresponde. */
export type MailEvaluado = {
  id: string;
  de: string;
  asunto: string;
  /** ISO 8601. */
  fecha: string;
  cuerpo: string;
  /** La completa el usuario a mano; null = todavía sin etiquetar. */
  carpetaEsperada: ClaveCarpeta | null;
};

export type ArchivoEvaluacion = {
  /** Las carpetas válidas, con su descripción, para saber qué poner. */
  carpetas: { clave: ClaveCarpeta; descripcion: string }[];
  mails: MailEvaluado[];
};

export type CasoEtiquetado = MailEvaluado & { carpetaEsperada: ClaveCarpeta };

/** El archivo no se puede usar: el mensaje dice qué corregir. */
export class ErrorArchivoEvaluacion extends Error {
  constructor(mensaje: string, options?: ErrorOptions) {
    super(mensaje, options);
    this.name = "ErrorArchivoEvaluacion";
  }
}

const CLAVES = CARPETAS_POR_DEFECTO.map((c) => c.clave);

/**
 * Elige qué mails evaluar como lo haría el producto: el más nuevo de cada
 * conversación, sin los de `excluir` (los resúmenes de Inboxa), hasta `cantidad`.
 */
export function seleccionarParaEvaluar(
  mails: Mail[],
  excluir: Set<string>,
  cantidad: number,
): Mail[] {
  const masNuevoPorHilo = new Map<string, Mail>();
  for (const mail of mails) {
    if (excluir.has(mail.id)) continue;
    const actual = masNuevoPorHilo.get(mail.hiloId);
    if (!actual || mail.fecha > actual.fecha) masNuevoPorHilo.set(mail.hiloId, mail);
  }
  return [...masNuevoPorHilo.values()]
    .sort((a, b) => b.fecha.getTime() - a.fecha.getTime())
    .slice(0, cantidad);
}

/** Arma el archivo para etiquetar: en blanco, para no sesgar al que etiqueta. */
export function armarArchivo(mails: Mail[]): ArchivoEvaluacion {
  return {
    carpetas: CARPETAS_POR_DEFECTO.map(({ clave, descripcion }) => ({ clave, descripcion })),
    mails: mails.map((mail) => {
      // Lo mismo que recibe la IA en el producto: así se evalúa eso.
      const { de, asunto, fecha, cuerpo } = prepararMail(mail);
      return { id: mail.id, de, asunto, fecha: fecha.toISOString(), cuerpo, carpetaEsperada: null };
    }),
  };
}

const esquemaArchivo = z.object({
  mails: z.array(
    z.object({
      id: z.string(),
      de: z.string(),
      asunto: z.string(),
      fecha: z.string().refine((f) => !Number.isNaN(Date.parse(f)), "no es una fecha válida"),
      cuerpo: z.string(),
      carpetaEsperada: z.string().nullable(),
    }),
  ),
});

/**
 * Lee el archivo etiquetado a mano. Los que siguen en null se saltean (se
 * cuentan en `sinEtiqueta`); una clave inválida corta con un mensaje claro.
 */
export function leerArchivo(texto: string): { casos: CasoEtiquetado[]; sinEtiqueta: number } {
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch (error) {
    throw new ErrorArchivoEvaluacion(
      `El archivo no es un JSON válido (¿una coma de más o una comilla sin cerrar?): ${(error as Error).message}`,
      { cause: error },
    );
  }
  const leido = esquemaArchivo.safeParse(datos);
  if (!leido.success) throw new ErrorArchivoEvaluacion(explicarError(leido.error, datos));

  const casos: CasoEtiquetado[] = [];
  let sinEtiqueta = 0;
  for (const mail of leido.data.mails) {
    if (mail.carpetaEsperada === null) {
      sinEtiqueta++;
      continue;
    }
    if (!CLAVES.includes(mail.carpetaEsperada as ClaveCarpeta)) {
      throw new ErrorArchivoEvaluacion(
        `El mail ${mail.id} ("${mail.asunto}") tiene carpetaEsperada "${mail.carpetaEsperada}", que no existe. Valen: ${CLAVES.join(", ")} (o null para saltearlo).`,
      );
    }
    casos.push({ ...mail, carpetaEsperada: mail.carpetaEsperada as ClaveCarpeta });
  }
  return { casos, sinEtiqueta };
}

/** Traduce el primer problema de zod a algo que se pueda corregir a mano. */
function explicarError(error: z.ZodError, datos: unknown): string {
  const [problema] = error.issues;
  const [lista, indice, campo] = problema.path;
  if (lista === "mails" && typeof indice === "number") {
    const mail = (datos as { mails: { id?: unknown }[] }).mails[indice];
    const id = typeof mail?.id === "string" ? ` (id ${mail.id})` : "";
    const queCampo = campo === undefined ? "" : `, campo "${String(campo)}"`;
    return `El mail #${indice + 1}${id}${queCampo}: ${problema.message}.`;
  }
  return `El archivo no tiene la forma esperada (una lista "mails" con id, de, asunto, fecha, cuerpo y carpetaEsperada): ${z.prettifyError(error)}`;
}
