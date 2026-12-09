import "server-only";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth/auth";

/** GET/POST handlers for /api/auth/* (Google login, callback, session). */
export const authHandlers = toNextJsHandler((request) =>
  getAuth().handler(request),
);
