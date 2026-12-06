import { toNextJsHandler } from "better-auth/next-js";
import { obtenerAuth } from "@/lib/auth/auth";

// Better Auth atiende todo /api/auth/*: inicio del login con Google, el
// callback al que Google vuelve, obtener la sesión y cerrar sesión.
export const { GET, POST } = toNextJsHandler((request) =>
  obtenerAuth().handler(request),
);
