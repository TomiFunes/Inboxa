import { manejadoresAuth } from "@/lib/auth/handler";

// Better Auth atiende todo /api/auth/*: inicio del login con Google, el
// callback al que Google vuelve, obtener la sesión y cerrar sesión.
export const { GET, POST } = manejadoresAuth;
