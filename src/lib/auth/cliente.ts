import { createAuthClient } from "better-auth/react";

// Cliente de Better Auth para componentes del navegador ("use client"):
// iniciar sesión con Google y cerrar sesión. Llama a /api/auth/* del
// mismo sitio, así que no necesita URL ni secretos.
export const authCliente = createAuthClient();
