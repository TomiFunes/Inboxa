import { authHandlers } from "@/lib/auth/handler";

// Better Auth handles all of /api/auth/*: starting the Google login, the
// callback Google returns to, getting the session and signing out.
export const { GET, POST } = authHandlers;
