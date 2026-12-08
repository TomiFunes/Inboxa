import type { Textos } from "@/lib/idioma/textos";
import type { RemitentePersonal } from "@/lib/remitentes/almacen";
import type { EstadoRemitente } from "./acciones-remitentes";
import { FormularioRemitente } from "./formulario-remitente";

/**
 * Las direcciones personales del usuario: lista con "quitar" por fila y el
 * formulario para agregar. Las acciones llegan por props para poder testearla.
 */
export function VistaRemitentes({
  remitentes,
  textos,
  agregar,
  quitar,
}: {
  remitentes: RemitentePersonal[];
  textos: Textos["remitentes"];
  agregar: (anterior: EstadoRemitente, formulario: FormData) => Promise<EstadoRemitente>;
  quitar: (id: string) => Promise<void>;
}) {
  return (
    <section aria-labelledby="remitentes-titulo" className="w-full max-w-xl">
      <h2
        id="remitentes-titulo"
        className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500"
      >
        {textos.titulo}
      </h2>
      <div className="flex flex-col gap-3 rounded-xl bg-white px-4 py-3 dark:bg-zinc-900">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{textos.explicacion}</p>
        {remitentes.length === 0 ? (
          <p className="text-sm text-zinc-500">{textos.vacio}</p>
        ) : (
          <ul className="divide-y divide-black/5 dark:divide-white/10">
            {remitentes.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                <span className="truncate text-sm">{r.email}</span>
                {/* Un formulario por fila: funciona aunque el JavaScript no haya cargado. */}
                <form action={quitar.bind(null, r.id)}>
                  <button
                    type="submit"
                    className="text-sm text-zinc-500 underline-offset-2 hover:text-red-600 hover:underline"
                  >
                    {textos.quitar}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <FormularioRemitente
          accion={agregar}
          placeholder={textos.placeholder}
          texto={textos.agregar}
          textoAgregando={textos.agregando}
        />
      </div>
    </section>
  );
}
