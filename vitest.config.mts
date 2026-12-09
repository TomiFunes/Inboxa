import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  // react: compiles JSX/TSX so the components can be rendered.
  plugins: [react()],
  // Reads the tsconfig.json aliases (like @/*) so the tests understand them
  // the same way as the app. Vite does it on its own; a plugin is no longer needed.
  resolve: {
    tsconfigPaths: true,
    alias: {
      "server-only": fileURLToPath(
        new URL("./test/server-only-empty.ts", import.meta.url),
      ),
    },
  },
  test: {
    // jsdom fakes a browser (DOM) inside Node.
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    // The integration tests (*.int.test.ts) use the real database:
    // they run separately with `npm run test:integration`.
    exclude: ["**/node_modules/**", "**/*.int.test.ts"],
  },
});
