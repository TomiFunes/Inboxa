// Configuración de la CLI de Prisma (migraciones, generate, studio).
// La app no usa este archivo: se conecta desde src/lib/db.ts.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Las migraciones usan la conexión DIRECTA de Neon (sin -pooler):
    // el pooler reparte conexiones entre clientes y rompe los bloqueos
    // que Prisma necesita para aplicar migraciones de forma segura.
    // Se lee con process.env (y no con env() de Prisma) para que
    // `prisma generate` funcione aunque no haya base, por ejemplo en CI.
    url: process.env.DIRECT_URL ?? "",
  },
});
