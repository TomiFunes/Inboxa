import "server-only";
import { toNextJsHandler } from "better-auth/next-js";
import { obtenerAuth } from "@/lib/auth/auth";

/** Manejadores GET/POST de /api/auth/* (login con Google, callback, sesión). */
export const manejadoresAuth = toNextJsHandler((request) =>
  obtenerAuth().handler(request),
);
