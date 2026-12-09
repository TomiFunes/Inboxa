import "server-only";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth/auth";

/** Manejadores GET/POST de /api/auth/* (login con Google, callback, sesión). */
export const authHandlers = toNextJsHandler((request) =>
  getAuth().handler(request),
);
