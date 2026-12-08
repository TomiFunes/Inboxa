import { AlmacenRemitentesEnMemoria } from "./almacen";
import { contratoDeAlmacenRemitentes } from "./contrato-almacen";

contratoDeAlmacenRemitentes("en memoria", async (opciones) => ({
  almacen: new AlmacenRemitentesEnMemoria(opciones),
  usuarioId: "usuario-1",
  otroUsuarioId: "usuario-2",
}));
