import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Integration tests: they talk to the real database defined in .env.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      "server-only": fileURLToPath(
        new URL("./test/server-only-empty.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["**/*.int.test.ts"],
    exclude: ["**/node_modules/**"],
    // Loads .env (Vitest does not do it on its own for variables without the VITE_ prefix).
    setupFiles: ["dotenv/config"],
    // The database is in the cloud: we give more room than the default 5 s.
    testTimeout: 20_000,
  },
});
