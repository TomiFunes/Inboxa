import type { Mail } from "@/lib/correo/tipos";
import { localeDeFechas, type Idioma } from "@/lib/idioma/idiomas";
import type { Textos } from "@/lib/idioma/textos";
import { BotonConectarGmail } from "./boton-conectar-gmail";

/**
 * "Ana Pérez <ana@empresa.com>" → "Ana Pérez"; si no hay nombre, el email;
 * si no hay nada, `desconocido` (ya traducido).
 */
export function nombreRemitente(de: string, desconocido: string): string {
  const conNombre = /^\s*"?([^"<]+?)"?\s*<[^>]+>\s*$/.exec(de);
  if (conNombre) return conNombre[1];
  return de.replace(/[<>]/g, "").trim() || desconocido;
}

/** Sin Gmail conectado (o con el acceso revocado): invita a conectarlo. */
export function ConectarGmail({
  motivo = "nuevo",
  textos,
}: {
  motivo?: "nuevo" | "reconectar" | "error";
  textos: Textos;
}) {
  const { correo, login } = textos;
  const mensajes = {
    nuevo: correo.avisoNuevo,
    reconectar: correo.avisoReconectar,
    error: correo.avisoError,
  };
  return (
    <section className="flex max-w-md flex-col items-center gap-3 text-center">
      <p
        role={motivo === "nuevo" ? undefined : "alert"}
        className={motivo === "nuevo" ? "text-zinc-600 dark:text-zinc-400" : "text-sm text-red-600"}
      >
        {mensajes[motivo]}
      </p>
      <BotonConectarGmail
        texto={motivo === "nuevo" ? correo.conectarGmail : correo.reconectarGmail}
        redirigiendo={login.redirigiendo}
        noPudimosConectar={login.noPudimosConectar}
      />
      <p className="text-xs text-zinc-500">{correo.permisos}</p>
    </section>
  );
}

/** Últimos mails de la bandeja de entrada. */
export function ListaMails({
  mails,
  zonaHoraria,
  idioma,
  textos,
}: {
  mails: Mail[];
  zonaHoraria: string;
  idioma: Idioma;
  textos: Textos["correo"];
}) {
  if (mails.length === 0) {
    return <p className="text-zinc-600 dark:text-zinc-400">{textos.sinMails}</p>;
  }
  const hora = new Intl.DateTimeFormat(localeDeFechas(idioma), {
    timeZone: zonaHoraria,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <section className="w-full max-w-xl">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">
        {textos.ultimosMails}
      </h2>
      <ul className="divide-y divide-black/5 rounded-xl bg-white dark:divide-white/10 dark:bg-zinc-900">
        {mails.map((mail) => (
          <li key={mail.id} className="flex items-baseline gap-3 px-4 py-3">
            <span className="w-40 shrink-0 truncate font-medium">
              {nombreRemitente(mail.de, textos.remitenteDesconocido)}
            </span>
            <span className="flex-1 truncate text-zinc-700 dark:text-zinc-300">
              {mail.asunto}
            </span>
            <time
              dateTime={mail.fecha.toISOString()}
              className="shrink-0 text-xs text-zinc-500"
            >
              {hora.format(mail.fecha)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
