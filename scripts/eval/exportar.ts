// Baja tus mails, ya preparados como los ve la IA, a un JSON local para
// etiquetarlos a mano. Uso:
//   npm run eval:exportar -- --email tu@gmail.com [--cantidad 50] [--dias 30] [--reemplazar]
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { obtenerConectorDeCorreo } from "@/lib/correo/conector";
import { obtenerDb } from "@/lib/db";
import { armarArchivo, seleccionarParaEvaluar } from "@/lib/evaluacion/archivo";
import { ErrorArgumentos, leerArgumentos, numeroPositivo } from "@/lib/evaluacion/argumentos";
import { AlmacenResumenesPrisma } from "@/lib/resumen/almacen-prisma";

const ARCHIVO = "evals/clasificacion/mails.local.json";

async function main() {
  const args = leerArgumentos(process.argv.slice(2));
  if (typeof args.email !== "string") {
    console.error(
      "Uso: npm run eval:exportar -- --email tu@gmail.com [--cantidad 50] [--dias 30] [--reemplazar]",
    );
    process.exit(1);
  }
  const cantidad = numeroPositivo(args, "cantidad", 50);
  const dias = numeroPositivo(args, "dias", 30);

  // Antes de leer Gmail: no pisar un archivo que ya puede estar etiquetado.
  if (existsSync(ARCHIVO) && args.reemplazar !== true) {
    console.error(
      `Ya existe ${ARCHIVO} (puede tener tu etiquetado). Para generarlo de nuevo, agregá --reemplazar.`,
    );
    process.exit(1);
  }

  const usuario = await obtenerDb().usuario.findUnique({ where: { email: args.email } });
  if (!usuario) {
    console.error(`No hay ningún usuario con el email ${args.email}. Entrá una vez a Inboxa.`);
    process.exit(1);
  }
  const conector = await obtenerConectorDeCorreo(usuario.id);
  if (!conector) {
    console.error("Ese usuario no conectó Gmail: conectalo desde el panel de Inboxa.");
    process.exit(1);
  }

  const desde = new Date(Date.now() - dias * 24 * 3_600_000);
  // De más: después se descartan los resúmenes y los mensajes viejos de cada hilo.
  const mails = await conector.listarMailsDesde(desde, {
    incluirArchivados: true,
    limite: cantidad * 4,
  });
  const resumenes = await new AlmacenResumenesPrisma().mailsInsertados(
    usuario.id,
    mails.map((m) => m.id),
  );
  const archivo = armarArchivo(seleccionarParaEvaluar(mails, resumenes, cantidad));

  mkdirSync(dirname(ARCHIVO), { recursive: true });
  writeFileSync(ARCHIVO, `${JSON.stringify(archivo, null, 2)}\n`);
  console.log(`Exporté ${archivo.mails.length} mails a ${ARCHIVO}.`);
  console.log(
    'Siguiente paso: completá "carpetaEsperada" en cada mail con una de las claves de "carpetas" (o dejá null para saltearlo).',
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof ErrorArgumentos ? error.message : error);
    process.exit(1);
  });
