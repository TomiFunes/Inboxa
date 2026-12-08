import type { ClaveCarpeta } from "@/lib/procesamiento/carpetas";

/** Un mail dentro de una sección del resumen. Sin el cuerpo, a propósito. */
export type LineaResumen = {
  mailId: string;
  /** Solo el nombre del remitente (o su dirección, si no tiene nombre). */
  remitente: string;
  asunto: string;
  quePide: string;
  plazo: string | null;
  carpeta: ClaveCarpeta | null;
  /** Enlace para abrir la conversación; lo arma el conector. */
  enlace: string;
};

/** Las secciones del resumen como datos: el texto lo pone cada idioma. */
export type ContenidoResumen = {
  requiereAccion: LineaResumen[];
  porResponder: LineaResumen[];
  /** Cuántos se ordenaron solos (confianza alta), por carpeta. */
  ordenados: Partial<Record<ClaveCarpeta, number>>;
  dudosos: LineaResumen[];
};

export type ResumenGuardado = {
  id: string;
  /** Día local del usuario, "YYYY-MM-DD". */
  fecha: string;
  contenido: ContenidoResumen;
  creadoEn: Date;
};

export type DatosResumen = {
  fecha: string;
  contenido: ContenidoResumen;
  mailInsertadoId: string;
  etiquetaId: string;
};

/** Dónde se guardan los resúmenes (la base, o memoria en los tests). */
export interface AlmacenResumenes {
  /** Etiqueta usada por el último resumen del usuario, o null si nunca hubo. */
  ultimaEtiqueta(usuarioId: string): Promise<string | null>;
  /** Crea el resumen y le asigna los mails procesados de `mailIds`; devuelve su id. */
  guardar(usuarioId: string, datos: DatosResumen, mailIds: string[]): Promise<string>;
  /** Los últimos `cantidad` resúmenes, el más nuevo primero. */
  ultimos(usuarioId: string, cantidad: number): Promise<ResumenGuardado[]>;
  /**
   * De `mailIds`, los que son resúmenes que dejó Inboxa. El resumen queda en la
   * bandeja de entrada: sin esto, la corrida siguiente lo clasificaría.
   */
  mailsInsertados(usuarioId: string, mailIds: string[]): Promise<Set<string>>;
}

type ResumenEnMemoria = ResumenGuardado & DatosResumen & { usuarioId: string };

/** Almacén de mentira para testear sin base. */
export class AlmacenResumenesEnMemoria implements AlmacenResumenes {
  /** "usuarioId mailId" → resumenId: qué mails entraron en cada resumen. */
  private vinculados = new Map<string, string>();
  private resumenes: ResumenEnMemoria[] = [];
  private proximoId = 1;

  async ultimaEtiqueta(usuarioId: string) {
    return this.delUsuario(usuarioId)[0]?.etiquetaId ?? null;
  }

  async guardar(usuarioId: string, datos: DatosResumen, mailIds: string[]) {
    const id = `resumen-${this.proximoId++}`;
    // creadoEn creciente aunque se guarden dos en el mismo milisegundo.
    const creadoEn = new Date(Date.now() + this.proximoId);
    this.resumenes.push({ ...datos, id, usuarioId, creadoEn });
    for (const mailId of mailIds) this.vinculados.set(`${usuarioId} ${mailId}`, id);
    return id;
  }

  async ultimos(usuarioId: string, cantidad: number) {
    return this.delUsuario(usuarioId)
      .slice(0, cantidad)
      .map(({ id, fecha, contenido, creadoEn }) => ({ id, fecha, contenido, creadoEn }));
  }

  async mailsInsertados(usuarioId: string, mailIds: string[]) {
    const insertados = new Set(this.delUsuario(usuarioId).map((r) => r.mailInsertadoId));
    return new Set(mailIds.filter((id) => insertados.has(id)));
  }

  /** Solo para tests: el resumen al que quedó vinculado un mail. */
  resumenDe(usuarioId: string, mailId: string): string | null {
    return this.vinculados.get(`${usuarioId} ${mailId}`) ?? null;
  }

  private delUsuario(usuarioId: string) {
    return this.resumenes
      .filter((r) => r.usuarioId === usuarioId)
      .sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime());
  }
}
