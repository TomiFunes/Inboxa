import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Tests de integración: hablan con la base de datos real definida en .env.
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
    // Carga .env (Vitest no lo hace solo para variables sin prefijo VITE_).
    setupFiles: ["dotenv/config"],
    // La base está en la nube: damos más margen que el default de 5 s.
    testTimeout: 20_000,
  },
});
