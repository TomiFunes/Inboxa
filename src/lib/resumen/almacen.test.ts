import { AlmacenResumenesEnMemoria } from "./almacen";
import { contratoDeAlmacenResumenes } from "./contrato-almacen";

// Un almacén compartido y usuarios distintos: así los tests de aislamiento
// entre usuarios prueban algo de verdad.
const compartido = new AlmacenResumenesEnMemoria();
let usuarios = 0;

contratoDeAlmacenResumenes("memoria", async () => {
  const usuarioId = `usuario-${++usuarios}`;
  return {
    almacen: compartido,
    usuarioId,
    // En memoria no hay tabla de mails procesados: cualquier mailId se acepta.
    registrarMail: async () => {},
    resumenDeMail: async (mailId) => compartido.resumenDe(usuarioId, mailId),
  };
});
