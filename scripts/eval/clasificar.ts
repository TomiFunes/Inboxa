// Clasifica los mails etiquetados con un modelo real y reporta cómo le fue.
// GASTA PLATA (centavos por corrida). Uso:
//   npm run eval:clasificacion -- --modelo <id> [--precio-entrada N --precio-salida N] [--idioma es]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { leerArchivo, ErrorArchivoEvaluacion, type CasoEtiquetado } from "@/lib/evaluacion/archivo";
import { leerArgumentos } from "@/lib/evaluacion/argumentos";
import { calcularMetricas, costoEnDolares, type ResultadoCaso } from "@/lib/evaluacion/metricas";
import { formatearReporte } from "@/lib/evaluacion/reporte";
import { ClasificadorClaude } from "@/lib/ia/clasificador-claude";
import { idiomaValido } from "@/lib/idioma/idiomas";
import { CARPETAS_POR_DEFECTO } from "@/lib/procesamiento/carpetas";
import { enParalelo } from "@/lib/procesamiento/en-paralelo";

const ARCHIVO = "evals/clasificacion/mails.local.json";
const RESULTADOS = "evals/clasificacion/resultados";

async function main() {
  const args = leerArgumentos(process.argv.slice(2));
  if (typeof args.modelo !== "string") {
    console.error(
      "Uso: npm run eval:clasificacion -- --modelo <id> [--precio-entrada N --precio-salida N] [--idioma es]",
    );
    process.exit(1);
  }
  const modelo = args.modelo;
  const idioma = idiomaValido(args.idioma ?? "es") ?? "es";
  const precios =
    typeof args["precio-entrada"] === "string" && typeof args["precio-salida"] === "string"
      ? { entrada: Number(args["precio-entrada"]), salida: Number(args["precio-salida"]) }
      : null;

  let leido;
  try {
    leido = leerArchivo(readFileSync(ARCHIVO, "utf8"));
  } catch (error) {
    if (error instanceof ErrorArchivoEvaluacion) {
      console.error(error.message);
      process.exit(1);
    }
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      console.error(`No existe ${ARCHIVO}. Primero corré npm run eval:exportar.`);
      process.exit(1);
    }
    throw error;
  }
  const { casos, sinEtiqueta } = leido;
  if (casos.length === 0) {
    console.error("No hay mails etiquetados: completá carpetaEsperada en el archivo.");
    process.exit(1);
  }

  // El log de caché del clasificador taparía el reporte.
  console.info = () => {};
  const clasificador = new ClasificadorClaude({ modelo });
  const carpetas = CARPETAS_POR_DEFECTO.map(({ clave, descripcion }) => ({ clave, descripcion }));
  const clasificar = (caso: CasoEtiquetado) =>
    clasificador.clasificar(
      { de: caso.de, asunto: caso.asunto, fecha: new Date(caso.fecha), cuerpo: caso.cuerpo },
      carpetas,
      idioma,
    );

  console.log(`Clasificando ${casos.length} mails con ${modelo}…`);
  // Como el producto: el primero solo (escribe el caché), el resto de a 5.
  const [primero, ...resto] = casos;
  const salidas = [
    ...(await enParalelo([primero], 1, clasificar)),
    ...(await enParalelo(resto, 5, clasificar)),
  ];
  const resultados: ResultadoCaso[] = salidas.map((s, i) => {
    if (s.status === "rejected") console.error(`Falló ${casos[i].id}:`, s.reason);
    return { caso: casos[i], obtenido: s.status === "fulfilled" ? s.value : null };
  });

  const metricas = calcularMetricas(resultados);
  const consumo = clasificador.consumo;
  const costo = precios ? costoEnDolares(consumo, precios) : null;
  console.log("");
  console.log(formatearReporte(metricas, consumo, { modelo, costo, sinEtiqueta }));

  mkdirSync(RESULTADOS, { recursive: true });
  const fecha = new Date().toISOString().replace(/:/g, "-");
  const destino = `${RESULTADOS}/${modelo}-${fecha}.local.json`;
  writeFileSync(destino, `${JSON.stringify({ modelo, metricas, consumo, costo }, null, 2)}\n`);
  console.log(`\nDetalle (con los errores uno por uno) en ${destino}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
