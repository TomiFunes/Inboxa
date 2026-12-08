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
  Interfaz común `MailConnector` (listarMailsDesde, moverConversacionACarpeta,
  marcarConversacionConCarpeta, asegurarCarpeta: crea, recrea o renombra, insertarEnBandeja:
  deja un mail en el buzón propio, nunca lo envía); cada `Mail` trae `enlace`, que arma el conector;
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
- En Gmail, carpeta = etiqueta; mover = `threads/{id}/modify` agregando la etiqueta y quitando `INBOX`
  (se trabaja por conversación, nunca por mensaje suelto).
- Las etiquetas son `Inboxa/<nombre>` en el idioma del PERFIL (`Usuario.idioma`); `Carpeta` no guarda
  el nombre (sale de `textos.carpetas`) y cada corrida las renombra si el idioma cambió.
- IA en `src/lib/ia/`: único lugar que importa `@anthropic-ai/sdk` (lo verifica ESLint). El modelo sale de
  `CLAUDE_MODELO_CLASIFICACION` (nunca un ID de modelo en el código); `ANTHROPIC_API_KEY` la lee el SDK.
  Las instrucciones fijas van en `system` con caché: no meterles datos del mail.
- `src/lib/procesamiento/`: `procesarBandeja(usuarioId, idioma, deps)` orquesta todo con dependencias
  inyectadas; `crear.ts` arma las reales. En la base nunca se guarda el cuerpo de un mail
  (ver `docs/privacidad.md`).
- `src/lib/resumen/`: `procesarYResumir(usuario, idioma, deps)` es la corrida completa (ordenar +
  `entregarResumen`); si falla solo el resumen, la bandeja queda ordenada y se avisa. `armarResumen`
  es puro y escapa con `escaparHtml` todo lo que viene de un mail. `Resumen.contenido` guarda datos,
  no frases: el panel lo muestra en el idioma de la interfaz.
- `src/lib/remitentes/`: direcciones que el usuario marca como personales. `aplicarRemitentesPersonales`
  corrige lo que dijo la IA (`requiere_accion` gana; el resto pasa a `personal`, alta); la corrida lee
  la lista una sola vez. Almacén con contrato (`AlmacenRemitentesEnMemoria` / `AlmacenRemitentesPrisma`).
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
  Para la IA, `ClasificadorFalso` (`src/lib/ia/clasificador.ts`), nunca la API real; para la base,
  `AlmacenEnMemoria`, que cumple la misma batería que `AlmacenPrisma` (`contrato-almacen.ts`), y
  `AlmacenResumenesEnMemoria`, que cumple la de `AlmacenResumenesPrisma` (`src/lib/resumen/contrato-almacen.ts`)
  El `GmailConnector` se testea con `fetch` falso inyectado
- `npm run db:migrate -- --name <descripcion>` — crear y aplicar una migración tras cambiar `prisma/schema.prisma`
  (Prisma 7 no regenera el cliente solo; el script corre `prisma generate` después)
- `npm run db:studio` — explorar la base en el navegador
- `npm run eval:exportar -- --email <email> [--cantidad 50] [--dias 30] [--reemplazar]` — baja mails reales a
  `evals/clasificacion/mails.local.json` (en el `.gitignore`) para etiquetarlos a mano
- `npm run eval:clasificacion -- --modelo <id> [--precio-entrada N --precio-cache-leida N --precio-salida N]` — evalúa el clasificador:
  **gasta plata y lee datos reales**, nunca en tests ni en CI. Los scripts (`scripts/eval/`, con `tsx`) solo
  unen piezas; la lógica está en `src/lib/evaluacion/`, con tests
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
