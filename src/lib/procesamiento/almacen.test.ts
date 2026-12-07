import { AlmacenEnMemoria } from "./almacen";
import { contratoDeAlmacen } from "./contrato-almacen";

contratoDeAlmacen("en memoria", async () => ({
  almacen: new AlmacenEnMemoria(),
  usuarioId: "usuario-1",
}));
