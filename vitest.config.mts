import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  // react: compila JSX/TSX para que los componentes se puedan renderizar.
  plugins: [react()],
  // Lee los alias de tsconfig.json (como @/*) para que los tests los entiendan
  // igual que la app. Vite lo hace solo; ya no hace falta un plugin.
  resolve: {
    tsconfigPaths: true,
    alias: {
      "server-only": fileURLToPath(
        new URL("./test/server-only-vacio.ts", import.meta.url),
      ),
    },
  },
  test: {
    // jsdom simula un navegador (DOM) dentro de Node.
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    // Los tests de integración (*.int.test.ts) usan la base real:
    // se corren aparte con `npm run test:integracion`.
    exclude: ["**/node_modules/**", "**/*.int.test.ts"],
  },
});
