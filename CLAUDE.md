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
- Autenticación con Better Auth, solo login con Google. `src/lib/auth/` es el único lugar que
  importa `better-auth`; el resto usa `verificarSesion()` / `obtenerSesion()` de `src/lib/auth/sesion.ts`.
- Toda página, Server Action o Route Handler que lea o cambie datos de un usuario llama antes a
  `verificarSesion()`. El proxy (`src/proxy.ts`) es solo un chequeo optimista de la cookie.
- El login con Google pide solo `openid email profile`; el acceso al correo va por el conector, no por el login.
- Correo en `src/lib/correo/`: `tipos.ts` (contrato `MailConnector`, `Mail`, `ErrorDeConexionCorreo`),
  `conector.ts` (`obtenerConectorDeCorreo(usuarioId)`, único lugar que elige proveedor) y `gmail/`.
  Gmail se pide aparte con `linkSocial` y el permiso `gmail.modify` (`src/lib/auth/permisos.ts`);
  los tokens se guardan cifrados (`encryptOAuthTokens`) y el conector recibe solo `obtenerToken()`.
- En Gmail, carpeta = etiqueta; `moverACarpeta` agrega la etiqueta y quita `INBOX`; `crearCarpeta` es idempotente.
- Estas reglas las verifica ESLint (`no-restricted-imports` en `eslint.config.mjs`): no desactivarlas.
- `cacheComponents` está activo: lo que lea la sesión o la request va dentro de `<Suspense>`.
  Las páginas se separan en página (async, lee la sesión) + vista síncrona testeable.

## Idiomas (inglés por defecto, español opcional)
- Todo texto visible sale de `src/lib/idioma/textos/`: `en.ts` es la fuente de verdad y `es.ts`
  usa `satisfies Textos` (si falta una clave, el build falla). ESLint (`react/jsx-no-literals`)
  prohíbe texto suelto en el JSX de `src/app` (no ve strings entre llaves ni atributos: revisarlos a mano).
- Los textos con datos son funciones (`saludo: (nombre) => ...`). Las fechas usan `localeDeFechas(idioma)`.
- Idioma de la interfaz: cookie `inboxa-idioma` → `Usuario.idioma` → `en` (`obtenerIdioma()` /
  `obtenerTextos()` de `src/lib/idioma/servidor.ts`). Al iniciar sesión, la cookie se copia al perfil.
- `Usuario.idioma` es el idioma de lo que Inboxa escribe en el Gmail del usuario (etiquetas, resumen).
- Las vistas reciben `textos` por props; sus tests usan `textosDe("en")` (y al menos uno con `"es"`).
  Los botones de cliente reciben solo sus strings, no el diccionario entero.
- Los `fallback` de `<Suspense>` no llevan palabras (`<Esqueleto />`): se pre-generan sin saber el idioma.
- Código, comentarios, logs, errores internos y commits siguen en español. README en inglés + `README.es.md`.

## Comandos
- `npm install` — instalar dependencias
- `npm run dev` — servidor de desarrollo en http://localhost:3000
- `npm run build` — build de producción (también verifica tipos)
- `npm run lint` — ESLint
- `npm test` — tests con Vitest, una sola corrida (la que usa CI)
- `npm run test:watch` — tests en modo watch mientras se programa
- `npm run test:integracion` — tests contra la base real (`*.int.test.ts`, necesitan `.env`)
- Los tests van junto al código (`archivo.test.tsx` al lado de `archivo.tsx`)
- Tests de sesión: instancia de auth de test con el plugin `testUtils` (ver `src/lib/auth/auth.int.test.ts`);
  nunca agregar `testUtils` a la configuración de producción
- Tests del núcleo que usan correo: `ConectorEnMemoria` (`src/lib/correo/en-memoria.ts`), nunca Gmail real.
  El `GmailConnector` se testea con `fetch` falso inyectado
- `npm run db:migrate -- --name <descripcion>` — crear y aplicar una migración tras cambiar `prisma/schema.prisma`
  (Prisma 7 no regenera el cliente solo; el script corre `prisma generate` después)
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
