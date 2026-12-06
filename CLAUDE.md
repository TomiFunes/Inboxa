# Inboxa

Asistente de correo con IA para empresas: antes de la hora de entrada de cada usuario,
lee sus mails nuevos, los clasifica en carpetas y genera un resumen.

## Stack
- Next.js (App Router) + TypeScript estricto
- Tailwind CSS + shadcn/ui
- PostgreSQL + Prisma
- API de Claude (clasificación y resúmenes)
- Worker separado para el proceso programado

## Arquitectura (reglas obligatorias)
- Toda lógica de proveedor de correo va dentro de un conector.
  Interfaz común `MailConnector` (listarMailsDesde, moverACarpeta, crearCarpeta);
  implementaciones `GmailConnector` y `OutlookConnector`.
  El núcleo (IA, scheduler, UI) nunca importa nada específico de Gmail u Outlook.
- Los secretos solo se leen desde variables de entorno; nunca se escriben en el código.

## Comandos
- `npm install` — instalar dependencias
- `npm run dev` — servidor de desarrollo en http://localhost:3000
- `npm run build` — build de producción (también verifica tipos)
- `npm run lint` — ESLint
- `npm test` — tests con Vitest, una sola corrida (la que usa CI)
- `npm run test:watch` — tests en modo watch mientras se programa
- `npm run test:integracion` — tests contra la base real (`*.int.test.ts`, necesitan `.env`)
- Los tests van junto al código (`archivo.test.tsx` al lado de `archivo.tsx`)
- `npm run db:migrate -- --name <descripcion>` — crear y aplicar una migración tras cambiar `prisma/schema.prisma`
- `npm run db:studio` — explorar la base en el navegador
- Base de datos: PostgreSQL en Neon. La app usa `DATABASE_URL` (pooled); las migraciones usan `DIRECT_URL` (directa)
- Región: todo en São Paulo (Neon `aws-sa-east-1`, Vercel `gru1` en `vercel.json`). Servidor y base siempre en la misma región
- El cliente de la base se obtiene con `obtenerDb()` de `src/lib/db.ts`; nunca crear `PrismaClient` directo en la app
- Prisma fijado en 7.x (la 8 está en RC); el cliente generado en `src/generated/` no se versiona
- Next.js 16: antes de escribir código de Next, leer la guía en `node_modules/next/dist/docs/` (ver `AGENTS.md`)

## Flujo de trabajo
- Una rama por funcionalidad y un PR hacia `main`; nunca se hace commit directo a `main` desde la Fase 1.
- Commits con Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`...).
- Todo cambio lleva tests; correr tests y lint antes de dar algo por terminado.

## Preferencias
- Responder en español y explicar el porqué de cada decisión: el autor está aprendiendo.
