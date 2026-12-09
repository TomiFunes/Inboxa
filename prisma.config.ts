// Prisma CLI configuration (migrations, generate, studio).
// The app does not use this file: it connects from src/lib/db.ts.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Migrations use Neon's DIRECT connection (without -pooler):
    // the pooler shares connections between clients and breaks the locks
    // Prisma needs to apply migrations safely.
    // It is read with process.env (not Prisma's env()) so that
    // `prisma generate` works even without a database, for example in CI.
    url: process.env.DIRECT_URL ?? "",
  },
});
