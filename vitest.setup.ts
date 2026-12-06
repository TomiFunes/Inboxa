import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Desmonta lo renderizado después de cada test para que no se mezclen entre sí.
// Testing Library lo hace solo cuando Vitest usa globals; acá no los usamos,
// así que lo registramos a mano.
afterEach(() => {
  cleanup();
});
