import type { Idioma } from "@/lib/idioma/idiomas";
import type { Textos } from "@/lib/idioma/textos";
import type { ContenidoResumen, LineaResumen, ResumenGuardado } from "@/lib/resumen/almacen";
import { fechaCorta, textoDeLinea, textoDeOrdenados } from "@/lib/resumen/armar-resumen";

type TextosResumen = Pick<Textos, "resumen" | "carpetas">;

/**
 * El último resumen completo y, debajo, los anteriores desplegables.
 * `idioma` es el de la INTERFAZ: el contenido guarda datos, no frases, así
 * que se muestra en el idioma que el usuario está mirando.
 */
export function VistaResumenes({
  resumenes,
  idioma,
  textos,
}: {
  resumenes: ResumenGuardado[];
  idioma: Idioma;
  textos: TextosResumen;
}) {
  const t = textos.resumen;
  if (resumenes.length === 0) {
    return <p className="text-zinc-600 dark:text-zinc-400">{t.sinResumenes}</p>;
  }
  const [ultimo, ...anteriores] = resumenes;
  return (
    <>
      <section aria-labelledby="resumen-ultimo" className="w-full max-w-xl">
        <h2
          id="resumen-ultimo"
          className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500"
        >
          {t.ultimo}
        </h2>
        <div className="rounded-xl bg-white px-4 py-3 dark:bg-zinc-900">
          <p className="text-xs text-zinc-500">{fechaCorta(ultimo.fecha, idioma)}</p>
          <Secciones contenido={ultimo.contenido} idioma={idioma} textos={textos} />
        </div>
      </section>
      {anteriores.length > 0 && (
        <section aria-labelledby="resumen-historial" className="w-full max-w-xl">
          <h2
            id="resumen-historial"
            className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500"
          >
            {t.historial}
          </h2>
          <ul className="divide-y divide-black/5 rounded-xl bg-white dark:divide-white/10 dark:bg-zinc-900">
            {anteriores.map((r) => (
              <li key={r.id}>
                {/* <details> se despliega sin JavaScript. */}
                <details className="px-4 py-3">
                  <summary className="cursor-pointer">
                    {`${fechaCorta(r.fecha, idioma)} · ${t.resumenCorto(r.contenido.requiereAccion.length)}`}
                  </summary>
                  <Secciones contenido={r.contenido} idioma={idioma} textos={textos} />
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Las mismas secciones que el mail del resumen. */
function Secciones({
  contenido,
  idioma,
  textos,
}: {
  contenido: ContenidoResumen;
  idioma: Idioma;
  textos: TextosResumen;
}) {
  const t = textos.resumen;
  const ordenados = textoDeOrdenados(contenido, idioma);
  const nadaUrgente =
    contenido.requiereAccion.length === 0 && contenido.porResponder.length === 0;
  return (
    <div className="flex flex-col gap-3 pt-2">
      {nadaUrgente && <p>{t.nadaUrgente}</p>}
      <Lista titulo={t.requiereAccion} lineas={contenido.requiereAccion} abrir={t.abrir} />
      <Lista titulo={t.porResponder} lineas={contenido.porResponder} abrir={t.abrir} />
      {ordenados && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {t.ordenados}
          </h3>
          <p>{ordenados}</p>
        </div>
      )}
      <Lista titulo={t.dudosos} lineas={contenido.dudosos} abrir={t.abrir} />
    </div>
  );
}

function Lista({ titulo, lineas, abrir }: { titulo: string; lineas: LineaResumen[]; abrir: string }) {
  if (lineas.length === 0) return null;
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{titulo}</h3>
      <ul className="flex flex-col gap-1">
        {lineas.map((l) => (
          <li key={l.mailId} className="flex items-baseline gap-2">
            <span className="flex-1">{textoDeLinea(l)}</span>
            <a
              href={l.enlace}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-sm text-blue-600 hover:underline dark:text-blue-400"
            >
              {abrir}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
