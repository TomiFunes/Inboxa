import { AlmacenRemitentesEnMemoria } from "./store";
import { contratoDeAlmacenRemitentes } from "./store-contract";

contratoDeAlmacenRemitentes("en memoria", async (opciones) => ({
  almacen: new AlmacenRemitentesEnMemoria(opciones),
  usuarioId: "usuario-1",
  otroUsuarioId: "usuario-2",
}));
