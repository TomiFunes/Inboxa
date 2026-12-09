import { AlmacenEnMemoria } from "./store";
import { contratoDeAlmacen } from "./store-contract";

contratoDeAlmacen("en memoria", async () => ({
  almacen: new AlmacenEnMemoria(),
  usuarioId: "usuario-1",
}));
