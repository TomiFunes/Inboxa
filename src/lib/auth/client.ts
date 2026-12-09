import { createAuthClient } from "better-auth/react";

// Better Auth client for browser components ("use client"):
// sign in with Google and sign out. It calls /api/auth/* on the
// same site, so it needs no URL or secrets.
export const authClient = createAuthClient();
