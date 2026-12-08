import type { Confianza } from "@/lib/ia/clasificador";
import { CARPETAS_POR_DEFECTO, type ClaveCarpeta } from "./carpetas";

/** Una carpeta del usuario tal como la usa el orquestador. */
export type CarpetaGuardada = {
  id: string;
  clave: ClaveCarpeta;
  /** Sale de CARPETAS_POR_DEFECTO según la clave: no se guarda en la base. */
  descripcion: string;
  quedaEnBandeja: boolean;
  idEnProveedor: string | null;
};

/** Lo que queda registrado de un mail clasificado. Sin el cuerpo, a propósito. */
export type RegistroProcesado = {
  mailId: string;
  hiloId: string;
  carpetaId: string | null;
  confianza: Confianza;
  quePide: string;
  plazo: string | null;
  movido: boolean;
  remitente: string;
  asunto: string;
  recibidoEn: Date;
};

/** Dónde guarda el orquestador lo que ya hizo (la base, o memoria en los tests). */
export interface AlmacenProcesamiento {
  /** Crea las carpetas por defecto que falten; devuelve las activas, por orden. */
  asegurarCarpetas(usuarioId: string): Promise<CarpetaGuardada[]>;
  guardarIdEnProveedor(carpetaId: string, idEnProveedor: string): Promise<void>;
  /** De `mailIds`, los que ya se clasificaron antes. */
  mailsYaProcesados(usuarioId: string, mailIds: string[]): Promise<Set<string>>;
  /** De `hiloIds`, las conversaciones que alguna vez fueron a una carpeta que queda en la bandeja (requiere_accion, personal). */
  hilosProtegidos(usuarioId: string, hiloIds: string[]): Promise<Set<string>>;
  /** Registra el mail; si ya estaba registrado, no hace nada. */
  guardarProcesado(usuarioId: string, registro: RegistroProcesado): Promise<void>;
}

export function descripcionDe(clave: string): string {
  return CARPETAS_POR_DEFECTO.find((c) => c.clave === clave)?.descripcion ?? "";
}

type CarpetaEnMemoria = CarpetaGuardada & { usuarioId: string; orden: number };

/** Almacén de mentira para testear el orquestador sin base. */
export class AlmacenEnMemoria implements AlmacenProcesamiento {
  readonly registros: (RegistroProcesado & { usuarioId: string })[] = [];
  private carpetas: CarpetaEnMemoria[] = [];
  private proximoId = 1;

  async asegurarCarpetas(usuarioId: string) {
    for (const definicion of CARPETAS_POR_DEFECTO) {
      const existe = this.carpetas.some(
        (c) => c.usuarioId === usuarioId && c.clave === definicion.clave,
      );
      if (!existe) {
        this.carpetas.push({
          id: `carpeta-db-${this.proximoId++}`,
          usuarioId,
          clave: definicion.clave,
          descripcion: definicion.descripcion,
          quedaEnBandeja: definicion.quedaEnBandeja,
          orden: definicion.orden,
          idEnProveedor: null,
        });
      }
    }
    return this.carpetas
      .filter((c) => c.usuarioId === usuarioId)
      .sort((a, b) => a.orden - b.orden)
      .map(({ id, clave, descripcion, quedaEnBandeja, idEnProveedor }) => ({
        id,
        clave,
        descripcion,
        quedaEnBandeja,
        idEnProveedor,
      }));
  }

  async guardarIdEnProveedor(carpetaId: string, idEnProveedor: string) {
    const carpeta = this.carpetas.find((c) => c.id === carpetaId);
    if (carpeta) carpeta.idEnProveedor = idEnProveedor;
  }

  async mailsYaProcesados(usuarioId: string, mailIds: string[]) {
    return new Set(
      this.registros
        .filter((r) => r.usuarioId === usuarioId && mailIds.includes(r.mailId))
        .map((r) => r.mailId),
    );
  }

  async hilosProtegidos(usuarioId: string, hiloIds: string[]) {
    const ids = new Set(
      this.carpetas
        .filter((c) => c.usuarioId === usuarioId && c.quedaEnBandeja)
        .map((c) => c.id),
    );
    return new Set(
      this.registros
        .filter(
          (r) =>
            r.usuarioId === usuarioId &&
            hiloIds.includes(r.hiloId) &&
            r.carpetaId !== null &&
            ids.has(r.carpetaId),
        )
        .map((r) => r.hiloId),
    );
  }

  async guardarProcesado(usuarioId: string, registro: RegistroProcesado) {
    const existe = this.registros.some(
      (r) => r.usuarioId === usuarioId && r.mailId === registro.mailId,
    );
    if (!existe) this.registros.push({ ...registro, usuarioId });
  }
}
