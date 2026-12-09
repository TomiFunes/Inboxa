/** Cuántas direcciones personales puede marcar cada usuario. */
export const MAX_REMITENTES_PERSONALES = 200;

export type RemitentePersonal = { id: string; email: string };

export type ResultadoAgregar = "agregado" | "ya-estaba" | "tope";

/** Las direcciones que el usuario marcó como personales. Los emails llegan ya normalizados. */
export interface AlmacenRemitentes {
  /** Ordenadas por email. */
  listar(usuarioId: string): Promise<RemitentePersonal[]>;
  agregar(usuarioId: string, email: string): Promise<ResultadoAgregar>;
  /** Solo borra si el id es de ese usuario. */
  quitar(usuarioId: string, id: string): Promise<void>;
}

type Fila = RemitentePersonal & { usuarioId: string };

/** Doble en memoria para los tests: cumple el mismo contrato que AlmacenRemitentesPrisma. */
export class AlmacenRemitentesEnMemoria implements AlmacenRemitentes {
  private filas: Fila[] = [];
  private readonly tope: number;

  constructor({ tope = MAX_REMITENTES_PERSONALES }: { tope?: number } = {}) {
    this.tope = tope;
  }

  async listar(usuarioId: string) {
    return this.filas
      .filter((f) => f.usuarioId === usuarioId)
      .map(({ id, email }) => ({ id, email }))
      .sort((a, b) => a.email.localeCompare(b.email));
  }

  async agregar(usuarioId: string, email: string): Promise<ResultadoAgregar> {
    const delUsuario = this.filas.filter((f) => f.usuarioId === usuarioId);
    if (delUsuario.some((f) => f.email === email)) return "ya-estaba";
    if (delUsuario.length >= this.tope) return "tope";
    this.filas.push({ id: crypto.randomUUID(), usuarioId, email });
    return "agregado";
  }

  async quitar(usuarioId: string, id: string) {
    this.filas = this.filas.filter((f) => !(f.id === id && f.usuarioId === usuarioId));
  }
}
