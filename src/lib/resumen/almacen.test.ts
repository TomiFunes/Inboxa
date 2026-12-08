import { expect, test } from "vitest";
import { AlmacenResumenesEnMemoria } from "./almacen";
import { contratoDeAlmacenResumenes } from "./contrato-almacen";

// Un almacén compartido y usuarios distintos: así el test de aislamiento
// entre usuarios prueba algo de verdad.
const compartido = new AlmacenResumenesEnMemoria();
let usuarios = 0;

contratoDeAlmacenResumenes("memoria", async () => {
  const almacen = compartido;
  // En memoria no hay tabla de mails procesados: cualquier mailId se acepta.
  return { almacen, usuarioId: `usuario-${++usuarios}`, registrarMail: async () => {} };
});

test("guardar vincula los mails al resumen", async () => {
  const almacen = new AlmacenResumenesEnMemoria();
  const id = await almacen.guardar(
    "u1",
    {
      fecha: "2026-12-08",
      contenido: { requiereAccion: [], porResponder: [], ordenados: {}, dudosos: [] },
      mailInsertadoId: "ins-1",
      etiquetaId: "et-1",
    },
    ["m1", "m2"],
  );

  expect(almacen.vinculados.get("m1")).toBe(id);
  expect(almacen.vinculados.get("m2")).toBe(id);
});
