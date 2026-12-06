import { defineConfig } from "vitest/config";

// Tests de integración: hablan con la base de datos real definida en .env.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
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
