# English Codebase (PR solo de renombres) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Todo el código de Inboxa en inglés sin cambiar lo que la app hace, lo que le manda a
Claude, el mail de resumen ni lo que ve el usuario. Solo cambian los valores de contrato
listados en el spec, cada uno con su migración.

**Architecture:**
1. Se congelan en goldens las salidas que salen de la app.
2. Se fijan con claves explícitas los dos formatos propios que no deben cambiar: el pedido a
   Claude y el JSON de resúmenes.
3. Siguen cuatro pasadas: mover archivos, renombrar identificadores, cambiar valores (con
   migración) y traducir comentarios y strings. Las mecánicas se verifican con un diff de
   tokens que prueba qué clase de token cambió.
4. Al final, la documentación.

**Tech Stack:**
- API del compilador de TypeScript, para el codemod y las verificaciones;
- Vitest `toMatchFileSnapshot`;
- Prisma 7: `@map`, `migrate diff`, `migrate deploy`;
- `pg`, para contar valores sin exponer datos.

**Spec:** `docs/superpowers/specs/2026-12-09-english-codebase-design.md`. Sus tablas de
glosario y de valores de contrato son vinculantes para este plan.

## Global Constraints

**Lo que tiene que quedar igual**
- El pedido a Claude no cambia ni un byte: lo vigilan los goldens `test/golden/snapshots/claude-request.*.json`.
- Los goldens nunca se actualizan con `-u`. Única excepción: el paso de ids de HTML de la
  Tarea 4, y solo para `test/golden/views.test.tsx`.
- Ningún archivo de test termina con menos tests que en la línea de base
  (`$W/tools/test-counts.cjs`).

**Base de datos**
- Prohibido tocar `prisma/migrations/2026*` existentes: ni contenido, ni nombre de carpeta. Prisma guarda su checksum.
- Prohibido `prisma migrate dev`, `migrate reset` y `db push` en este plan.
- La única migración nueva es de datos (`UPDATE`) y se aplica con `npx prisma migrate deploy`, después de que `migrate diff` dé vacío.
- `src/generated/` no se edita: se borra y se regenera con `npx prisma generate`.

**Secretos y datos privados**
- `.env` no se lee nunca. Los scripts lo cargan con `node --env-file=.env` / `dotenv`.
- El autor cambia su `.env` a mano; le paso el cambio exacto.
- Nunca imprimir contenido de mails reales (archivo de evaluación, base): solo cantidades y claves.

**Cómo se trabaja**
- Los tests se corren con `CI=true`, para que un snapshot faltante falle en vez de
  escribirse. Vitest se corre desde PowerShell.
- No matar procesos del autor (`npm run dev`, `db:studio`). Antes de empezar se le pide que
  los cierre; si no, que los reinicie al final.
- Commits en inglés, Conventional Commits, terminados en
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Rama `refactor/english-codebase`;
  nunca commit a `main`.

**Queda en español a propósito** (lista del spec):
- los valores de `es.ts`;
- el prompt de `instructions.ts`, con `RESPONSE_LANGUAGE.es` y las etiquetas `De:`, `Fecha:`, `Asunto:`;
- `"(sin texto)"` y `"\n[…recortado]"` de `prepare-mail.ts`;
- `DEFAULT_FOLDERS[].description`;
- `src/lib/ai/wire.ts`;
- las claves y valores viejos del lector legado;
- los datos de ejemplo que hacen de mail real y los marcadores de cita en español;
- las tablas y columnas de la base.

## Review Focus

1. **Un resumen guardado antes del PR** se tiene que ver igual que antes. Tiene JSON con
   claves y valores en español, una línea con `carpeta: null` y `ordenados` sin todas las
   carpetas. Test: Tarea 5, `reads a summary saved before the rename`.
2. **Una base sin la migración de datos** (por ejemplo, producción más adelante): Inboxa
   tiene que frenar con un mensaje claro, no crear carpetas duplicadas. Test: Tarea 5,
   `refuses folder rows with unknown keys` (integración).
3. **Un `.env` que todavía tiene `CLAUDE_MODELO_CLASIFICACION`** da un error que nombra la
   variable nueva y la vieja. Test: Tarea 5, `explains the renamed model variable`.
4. **Cada respuesta posible de Claude** se traduce bien: las 7 claves de carpeta y las 3
   confianzas. Una clave fuera del enum da dudoso. Test: Tarea 5, tabla
   `maps every wire answer`.
5. **Un navegador que solo tiene la cookie vieja `inboxa-idioma`** usa el idioma del perfil,
   sin error. Test: Tarea 5, `ignores the old language cookie`.

## Convenciones

- `$W` = `.superpowers/sdd/2026-12-09-english-codebase/`, ignorado por git. Es un marcador: en los comandos va la ruta real, porque en PowerShell `$W` sería una variable vacía. Adentro:
  - herramientas en `$W/tools/`;
  - línea de base en `$W/baseline/`;
  - reportes en `$W/reports/`.
- **Chequeo completo de la tarea N.** Cada línea es comando → resultado esperado:
  1. `npx tsc --noEmit` → sin salida, exit 0.
  2. `npm run lint` → 0 problemas.
  3. PowerShell: `$env:CI='true'; npx vitest run --reporter=json --outputFile=$W/reports/unit-T<N>.json; $env:CI=$null` → todos pasan, goldens incluidos.
  4. `node $W/tools/test-counts.cjs $W/baseline/unit.json $W/reports/unit-T<N>.json $W/moves.tsv` → `0 files lost tests`.
  5. Tests de integración (`npm run test:integracion` antes de la Tarea 3, `npm run test:integration` después), con `--reporter=json --outputFile=$W/reports/int-T<N>.json` → todos pasan; test-counts contra `$W/baseline/int.json` → `0 files lost tests`.
  6. `npm run build` → exit 0.
  7. `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` → `No difference detected`, exit 0.

---

### Task 1: Línea de base, herramientas y goldens

**Files:**
- Create: `test/golden/claude-request.test.ts`, `test/golden/summary-email.test.ts`,
  `test/golden/texts.test.ts`, `test/golden/views.test.tsx`
- Create (los escribe la primera corrida): `test/golden/snapshots/*`
- Create (workspace, no se versiona):
  - `$W/tools/tokens.cjs`, `$W/tools/test-counts.cjs`, `$W/tools/db-counts.mjs`;
  - `$W/moves.tsv`;
  - `$W/baseline/{unit.json,int.json,db.txt}`.

**Interfaces:**
- Produces:
  - **`tokens.cjs <BASE> [--moves <tsv>] [--allow <kinds>]`**
    - Para cada archivo `.ts/.tsx/.mts/.mjs/.cjs` versionado (sin `src/generated`) compara
      sus tokens hoja con los de su versión en `BASE`. Los tokens salen del AST con
      `getChildren()`, sin JSDoc ni comentarios; la ruta vieja sale de `--moves`.
    - Comparación posicional. Si cambia la cantidad de tokens, informa `structural` con el
      primer índice distinto.
    - Imprime los cambios por clase (`Identifier`, `StringLiteral`, `Template*`, otros) y
      escribe los pares distintos viejo→nuevo en `$W/reports/`.
    - Exit 1 si cambia una clase que no está en `--allow`, o si un archivo es `structural` y no está en `--expect-structural <archivo,...>`.
  - **`test-counts.cjs <base.json> <now.json> [moves.tsv]`**
    - Lleva cada archivo de la base a su ruta nueva y compara la cantidad de tests.
    - Imprime los archivos que perdieron tests y los tests que fallan.
    - Termina con `0 files lost tests`; si no, exit 1.
  - **`db-counts.mjs`** (correr con `node --env-file=.env`). Imprime solo claves y números:
    - `clave, count` de `carpetas`;
    - `confianza, count` de `mails_procesados`;
    - el total de `mails_procesados`, `resumenes`, `remitentes_personales` y `usuarios`;
    - cuántas filas de `resumenes` tienen la forma vieja (`contenido ? 'requiereAccion'`).

- [ ] **Step 1: Pedirle al autor que cierre `npm run dev` y `db:studio`** (o que los
  reinicie al final). Crear `$W` con el script `sdd-workspace`. Copiar el mapa de
  movimientos de la Tarea 3 a `$W/moves.tsv`, una línea `viejo<TAB>nuevo`.

- [ ] **Step 2: Escribir `tokens.cjs`, `test-counts.cjs` y `db-counts.mjs`.** Pruebas rápidas:
  - `node $W/tools/tokens.cjs HEAD` → `0 changes`.
  - Con un identificador renombrado a mano en una copia temporal, informa `Identifier: 1`. Después se revierte.

- [ ] **Step 3: Línea de base**
  - PowerShell: `$env:CI='true'; npx vitest run --reporter=json --outputFile=$W/baseline/unit.json; $env:CI=$null` → `344 passed`.
  - `npx vitest run --config vitest.integracion.config.mts --reporter=json --outputFile=$W/baseline/int.json` → todos pasan. Anotar el número en el ledger.
  - `node --env-file=.env $W/tools/db-counts.mjs > $W/baseline/db.txt` → solo claves y números.
  - Chequeo 7 (`migrate diff`) → `No difference detected`.

- [ ] **Step 4: Escribir los goldens.** El código nuevo ya va en inglés: títulos, comentarios
  y nombres locales. Solo usa la API vieja que todavía existe.
  - **`claude-request.test.ts`**:
    - un cliente falso de Anthropic que guarda los parámetros de `messages.parse` y devuelve
      una respuesta válida;
    - `console.info` silenciado;
    - las carpetas armadas como en producción:
      `CARPETAS_POR_DEFECTO.map((c) => ({ clave: c.clave, descripcion: descripcionDe(c.clave) }))`;
    - tres mails pasados por `prepararMail`, uno por cada caso del prompt: uno con cita
      `El … escribió:` y firma `-- `, uno de cuerpo vacío (sale `(sin texto)`) y uno de
      `LARGO_MAXIMO_CUERPO + 100` caracteres (sale `[…recortado]`).
    - `it.each(["es","en"])("request sent to Claude (%s)")` → `JSON.stringify(calls, null, 2) + "\n"`.
      `calls` son los 3 pedidos; se compara con `toMatchFileSnapshot("./snapshots/claude-request.<lang>.json")`.
  - **`summary-email.test.ts`**:
    - `it.each(["en","es"])("summary email (%s)")` sobre un contenido con todo: 2 líneas que
      requieren acción (una con `plazo`, una sin plazo con `<b>&"'` en asunto y remitente), 1
      por responder, `ordenados` con 3 carpetas y 1 dudosa con `carpeta: null`.
      `armarResumen(contenido, lang, "2026-12-08")` →
      `` `${asunto}\n\n${texto}` `` a `summary-email.<lang>.txt`, y `html` a `summary-email.<lang>.html`.
    - `"summary email with nothing urgent (en)"` → `summary-email.quiet.en.txt` y `.html`.
  - **`texts.test.ts`**:
    - `it.each(["en","es"])("every visible text (%s)")` → `texts.<lang>.txt`.
    - Recorre `textosDe(lang)` en orden de declaración y emite una línea por valor, **sin
      claves**, para que renombrar claves no lo cambie.
    - Los strings van tal cual. Cada función se llama con `(0, "B")`, `(1, "B")` y `(3, "B")`,
      y se emite cada resultado.
  - **`views.test.tsx`**:
    - mockea `@/lib/auth/cliente` y `next/navigation` como los tests existentes;
    - `it.each(["en","es"])("views (%s)")` → `views.<lang>.html`: casos numerados
      `<!-- 01 home -->` … con `container.innerHTML`;
    - marcadores fijos en inglés, que no dependen de nombres de componentes;
    - casos:
      1. `VistaInicio`
      2. `VistaLogin` con `AvisoErrorLogin` y `BotonGoogle` adentro
      3. `VistaPanel` (`"Ana"`, `"08:30"`)
      4. `ConectarGmail` × 3 motivos
      5. `ListaMails` vacía y con 2 mails, uno sin nombre en `de` (zona `America/Argentina/Buenos_Aires`)
      6. `VistaRemitentes` vacía y con 2
      7. `VistaResumenes` vacía y con último más historial
      8. `BotonProcesar`
      9. `FormularioRemitente`
      10. `Esqueleto` × 2
      11. `SelectorIdioma`

- [ ] **Step 5: Correr los goldens para crear los snapshots**
  - PowerShell: `npx vitest run test/golden` (sin `CI`, solo esta vez) → `snapshots/` con 14 archivos.
  - Revisarlos a ojo: el pedido tiene `requiere_accion`, `alta`, `quePide` y
    `"(sin texto)"`; ningún archivo tiene `undefined` ni `[object Object]`.

- [ ] **Step 6: Probar que el golden muerde (RED)**
  - Cambiar un carácter de `snapshots/claude-request.es.json`.
  - PowerShell: `$env:CI='true'; npx vitest run test/golden; $env:CI=$null` → FAIL en `request sent to Claude (es)`.
  - `git checkout -- test/golden/snapshots` (o restaurar el archivo) → PASS.

- [ ] **Step 7: Commit** (spec y plan primero, aparte)
```bash
git add docs/superpowers/specs/2026-12-09-english-codebase-design.md docs/superpowers/plans/2026-12-09-english-codebase.md
git commit -m "docs: design and plan for the English codebase"
git add test/golden
git commit -m "test: golden snapshots of everything that leaves the app"
```

### Task 2: Fijar los formatos propios antes de renombrar

Cuando el codemod renombre los tipos, ni el pedido a Claude ni el JSON guardado tienen que
cambiar. Por eso sus claves pasan a strings explícitos, que el codemod no toca.

**Files:**
- Modify: `src/lib/ia/clasificador-claude.ts`
- Create: `src/lib/resumen/contenido-guardado.ts`, `src/lib/resumen/contenido-guardado.test.ts`
- Modify: `src/lib/resumen/almacen-prisma.ts`

**Interfaces:**
- Produces:
  - En `contenido-guardado.ts`: `leerContenidoGuardado(json: unknown): ContenidoResumen` y
    `contenidoParaGuardar(contenido: ContenidoResumen): ContenidoGuardado`.
  - `ContenidoGuardado` es el tipo exacto del JSON que se guarda hoy, con claves entre comillas.
  - `CLAVES_GUARDADAS` es la lista literal de las 7 claves de carpeta guardadas, con
    `satisfies readonly ClaveCarpeta[]`. En la Tarea 5 ese `satisfies` deja de compilar, y
    eso obliga a agregar el mapeo legado.

- [ ] **Step 1: Escribir los tests (RED)** en `contenido-guardado.test.ts`
  - `reads the stored JSON exactly as it is saved today`: un literal JSON con la forma
    actual (claves `requiereAccion`, `porResponder`, `ordenados`, `dudosos`; líneas con
    `mailId`, `remitente`, `asunto`, `quePide`, `plazo`, `carpeta`, `enlace`; una con
    `carpeta: null`) da el `ContenidoResumen` esperado.
  - `writes the same JSON shape it reads`: `contenidoParaGuardar(c)` hace `toStrictEqual`
    con ese mismo literal.
  - `rejects an unknown shape`: `leerContenidoGuardado({})` tira un error que menciona
    `resumenes.contenido`.
  - `rejects an unknown folder key`: una línea con `carpeta: "inventada"` tira.

- [ ] **Step 2: Correr** `npx vitest run src/lib/resumen/contenido-guardado.test.ts` → FAIL
  (el módulo no existe).

- [ ] **Step 3: Implementar**
  - Esquema zod con claves entre comillas.
  - `ordenados` con `z.partialRecord(z.enum(CLAVES_GUARDADAS), z.number())`: en zod 4,
    `z.record` con un enum exige todas las claves.
  - Pasar al dominio y volver con acceso por corchetes (`v["requiereAccion"]`).
  - Error: `new Error("resumenes.contenido has an unknown shape: " + z.prettifyError(error))`.

- [ ] **Step 4: Usarlo en `AlmacenResumenesPrisma`**
  - `guardar` escribe `contenido: contenidoParaGuardar(datos.contenido)`.
  - `ultimos` lee con `leerContenidoGuardado(f.contenido)`, en lugar del cast `as unknown as`.

- [ ] **Step 5: Claves del pedido a Claude como strings.** En `ClasificadorClaude.clasificar`:
  - el esquema queda `z.object({ "carpeta": …, "confianza": …, "quePide": …, "plazo": … })`;
  - la salida se lee con `salida["carpeta"]`, `salida["confianza"]`, `salida["quePide"]` y
    `salida["plazo"]`, también en `claves.includes(...)`.
  - Nada más cambia.

- [ ] **Step 6: Correr**
  - `npx vitest run src/lib/resumen src/lib/ia test/golden` → PASS, con los goldens idénticos.
  - Chequeo completo de la Tarea 2 → todo en verde. El contrato de integración de resúmenes
    escribe y lee con el formato fijado.

- [ ] **Step 7: Commit**
```bash
git add src/lib/ia/clasificador-claude.ts src/lib/resumen
git commit -m "refactor: pin the Claude wire keys and the stored summary format"
```

### Task 3: Mover archivos y carpetas

**Files:** el mapa de abajo, más `eslint.config.mjs`, `test/eslint-rules.test.ts`,
`vitest.config.mts`, `vitest.integration.config.mts` y `package.json`.

**Interfaces:**
- Consumes: `$W/moves.tsv`.
- Produces: las rutas nuevas. Desde acá, los imports son `@/lib/mail/...`, `@/lib/ai/...`, etc.

**Mapa.** Carpetas:
- `src/lib/correo` → `mail`
- `ia` → `ai`
- `idioma` → `i18n` (y `idioma/textos` → `i18n/texts`)
- `procesamiento` → `processing`
- `remitentes` → `senders`
- `resumen` → `summary`
- `evaluacion` → `evaluation`

Archivos (cada `.test`/`.int.test` sigue a su archivo):
```
scripts/eval/        clasificar→classification  exportar→export
src/app/             esqueleto→skeleton  selector-idioma→language-selector  vista-inicio→home-view
src/app/login/       boton-google→google-button  vista-login→login-view
src/app/panel/       acciones→actions  acciones-remitentes→sender-actions  boton-cerrar-sesion→sign-out-button
                     boton-conectar-gmail→connect-gmail-button  boton-procesar→process-button
                     formulario-remitente→sender-form  vista-correo→mail-view  vista-panel→panel-view
                     vista-remitentes→senders-view  vista-resumenes→summaries-view
src/lib/auth/        cliente→client  permisos→scopes  rutas→routes  sesion→session  tokens-correo→mail-tokens
src/lib/mail/        conector→connector  en-memoria→in-memory  recientes→recent  tipos→types  gmail/mensaje→gmail/message
src/lib/evaluation/  archivo→eval-file  argumentos→cli-args  evaluar→evaluate  metricas→metrics  reporte→report
src/lib/ai/          clasificador-claude→claude-classifier  clasificador→classifier  instrucciones→instructions
                     preparar-mail→prepare-mail
src/lib/i18n/        acciones→actions  idiomas→languages  perfil→profile  servidor→server  texts/textos.test→texts/texts.test
src/lib/processing/  almacen→store  almacen-prisma→prisma-store  carpetas→folders  contrato-almacen→store-contract
                     crear→create  en-paralelo→in-parallel  mensaje-resultado→result-message
                     procesar-bandeja→process-inbox
src/lib/senders/     almacen→store  almacen-prisma→prisma-store  contrato-almacen→store-contract  regla→rule
src/lib/summary/     almacen→store  almacen-prisma→prisma-store  armar-resumen→build-summary  consultas→queries
                     contenido→content  contenido-guardado→stored-content  contrato-almacen→store-contract
                     entregar-resumen→deliver-summary  procesar-y-resumir→process-and-summarize
test/                reglas-eslint→eslint-rules  server-only-vacio→server-only-empty
(raíz)               vitest.integracion.config.mts→vitest.integration.config.mts
```
Son 115 movimientos. Quedan igual, entre otros: `page.tsx`, `layout.tsx`, `route.ts`,
`login.test.tsx`, `panel.test.tsx`, `auth.ts`, `auth.int.test.ts`, `handler.ts`, `db*.ts`,
`proxy.ts`, `gmail-connector*`, `mime*` y `html*`.

- [ ] **Step 1: Escribir `$W/tools/move.cjs`**
  - Hace `git mv` de cada fila.
  - Después reescribe cada string que sea especificador de módulo:
    - en `import`, `export … from`, `import()` y `import("…")` de tipos;
    - en el primer argumento de `vi.mock`, `vi.doMock`, `vi.unmock`, `vi.importActual` y `vi.importMock`.
  - Cada especificador se resuelve desde la ubicación **vieja** del archivo que lo contiene
    (`@/` → `src/`; relativo; prueba `.ts`, `.tsx` y `/index.ts`). Se lleva el destino a su
    ruta nueva y se vuelve a escribir en el mismo estilo: alias sigue alias, relativo sigue
    relativo, sin extensión.
  - Cualquier especificador que no resuelva aborta todo.

- [ ] **Step 2: Correr** `node $W/tools/move.cjs $W/moves.tsv` → `115 moved, N specifiers rewritten, 0 unresolved`.

- [ ] **Step 3: Rutas fuera de imports, a mano**
  - `eslint.config.mjs`:
    - `group` `@/lib/correo/gmail/*` → `@/lib/mail/gmail/*`, y `**/correo/gmail/*` → `**/mail/gmail/*`;
    - `files`/`ignores` `src/lib/correo/**` → `src/lib/mail/**`, y `src/lib/ia/**` → `src/lib/ai/**`.
  - `test/eslint-rules.test.ts`: las rutas virtuales de los casos, a las carpetas nuevas
    (`src/lib/processing/example.ts`, `src/lib/mail/...`, `src/lib/ai/example.ts`).
  - Las dos configs de vitest apuntan a `./test/server-only-empty.ts`.
  - `package.json`:
    - `test:integration` → `vitest run --config vitest.integration.config.mts`;
    - `eval:export` → `scripts/eval/export.ts`;
    - `eval:classification` → `scripts/eval/classification.ts`.
    Los nombres viejos de los scripts desaparecen.

- [ ] **Step 4: Verificar**
  - `git status --short | grep -c "^R"` → 115, incluidos los 2 archivos de la Tarea 2.
  - `grep -rnE "lib/(correo|ia|idioma|procesamiento|remitentes|resumen|evaluacion)/|server-only-vacio|vitest\.integracion|eval/(clasificar|exportar)|test:integracion|eval:(exportar|clasificacion)" src test scripts *.mts *.mjs package.json` → sin resultados.
  - `node $W/tools/tokens.cjs HEAD --moves $W/moves.tsv --allow StringLiteral` → exit 0. El
    reporte de strings solo tiene especificadores y las rutas del Step 3.
  - Chequeo completo de la Tarea 3 → todo en verde, goldens idénticos.

- [ ] **Step 5: Commit**
```bash
git add -A && git commit -m "refactor: move files and folders to English names"
```

### Task 4: Renombrar identificadores (y Prisma, Better Auth y nombres escritos como strings)

**Files:** todos los `.ts/.tsx/.mts/.mjs` versionados salvo `src/generated/`, más
`prisma/schema.prisma` y `src/lib/auth/auth.ts`. Snapshot `test/golden/snapshots/views.*.html`
(solo los ids).

**Interfaces:**
- Produces: los nombres de las tablas siguientes. Las Tareas 5 a 7 los usan tal cual.

**Nombres exportados (vinculante)**, por módulo nuevo:
```
mail/types          ErrorDeConexionCorreo→MailConnectionError  OpcionesListado→ListOptions  MailParaInsertar→MailToInsert
                    Carpeta→Folder (id, nombre→name)
                    MailConnector: listarMailsDesde→listMailsSince  moverConversacionACarpeta→moveThreadToFolder
                      marcarConversacionConCarpeta→tagThreadWithFolder  asegurarCarpeta→ensureFolder  insertarEnBandeja→insertIntoInbox
                    Mail: hiloId→threadId  de→from  asunto→subject  fecha→date  extracto→snippet  cuerpoTexto→bodyText
                      carpetas→folders  enlace→link
mail/connector      obtenerConectorDeCorreo→getMailConnector
mail/in-memory      ConectorEnMemoria→InMemoryConnector
mail/recent         mailsDeLasUltimas24Horas→mailsFromLast24Hours  ResultadoRecientes→RecentMailsResult  VENTANA_HORAS→RECENT_WINDOW_HOURS
mail/gmail/*        OpcionesGmail→GmailOptions  ErrorRespuestaGmail→GmailResponseError  MensajeGmail→GmailMessage
                    ParteGmail→GmailPart  encabezado→header  decodificarCuerpo→decodeBody  cuerpoEnTexto→bodyAsText
                    htmlATexto→htmlToText  aMail→toMail  armarMime→buildMime  codificarAsunto→encodeSubject
auth/*              verificarSesion→verifySession  obtenerSesion→getSession  configuracionAuth→authConfig  obtenerAuth→getAuth
                    manejadoresAuth→authHandlers  authCliente→authClient  PERMISO_GMAIL→GMAIL_SCOPE
                    incluyePermisoGmail→includesGmailScope  RUTAS_PROTEGIDAS→PROTECTED_ROUTES  requiereLogin→requiresLogin
                    debeIrALogin→shouldRedirectToLogin  hayCookieDeSesion→hasSessionCookie
                    proveedorDeTokenGmail→gmailTokenProvider  tieneGmailConectado→hasGmailConnected
db                  crearPrismaClient→createPrismaClient  obtenerDb→getDb
ai/classifier       Confianza→Confidence  Clasificacion→Classification (carpeta→folder confianza→confidence quePide→ask
                      plazo→deadline)  CarpetaParaIA→AiFolder (clave→key descripcion→description)
                    Clasificador→Classifier (clasificar→classify)  ErrorDeConfiguracionIA→AiConfigurationError
                    ClasificadorFalso→FakeClassifier
ai/claude-classifier ClasificadorClaude→ClaudeClassifier (opciones modelo→model cliente→client; consumo→tokenUsage)
                    ConsumoTokens→TokenUsage (entrada→input cacheLeida→cacheRead cacheEscrita→cacheWrite salida→output)
ai/instructions     instrucciones→instructions  mailComoTexto→mailAsText  IDIOMA_DE_RESPUESTA→RESPONSE_LANGUAGE
ai/prepare-mail     prepararMail→prepareMail  MailParaIA→AiMail (cuerpo→body)  LARGO_MAXIMO_CUERPO→MAX_BODY_LENGTH
i18n/*              IDIOMAS→LANGUAGES  Idioma→Language  IDIOMA_POR_DEFECTO→DEFAULT_LANGUAGE  COOKIE_IDIOMA→LANGUAGE_COOKIE
                    idiomaValido→parseLanguage  elegirIdioma→pickLanguage  localeDeFechas→dateLocale
                    guardarIdiomaDelUsuario→saveUserLanguage  sincronizarIdiomaDelPerfil→syncProfileLanguage
                    obtenerIdioma→getLanguage  obtenerTextos→getTexts  cambiarIdioma→changeLanguage  Textos→Texts  textosDe→textsFor
processing/*        ClaveCarpeta→FolderKey  DefinicionCarpeta→FolderDefinition (quedaEnBandeja→staysInInbox orden→position)
                    CARPETAS_POR_DEFECTO→DEFAULT_FOLDERS  nombreDeCarpeta→folderName  nombreDeEtiqueta→labelName
                    AlmacenProcesamiento→ProcessingStore  AlmacenEnMemoria→InMemoryProcessingStore  AlmacenPrisma→PrismaProcessingStore
                    CarpetaGuardada→StoredFolder (idEnProveedor→externalId)  RegistroProcesado→ProcessedRecord
                    descripcionDe→descriptionOf  hilosProtegidos→protectedThreads  contratoDeAlmacen→processingStoreContract
                    CrearAlmacen→CreateProcessingStore  procesarBandeja→processInbox  DependenciasProcesamiento→ProcessingDeps
                    ResultadoProcesamiento→ProcessingResult (porCarpeta→byFolder)  MailDeLaCorrida→RunMail
                    EN_PARALELO→CONCURRENCY  TOPE_POR_CORRIDA→MAX_MAILS_PER_RUN  Accion→Action  decidirAccion→decideAction
                    hiloProtegido→threadIsProtected  asegurarCarpetas→ensureFolders  enParalelo→inParallel
                    mensajeDeResultado→resultMessage  procesarBandejaDe→processUserInbox
senders/*           normalizarEmail→normalizeEmail  direccionDe→addressOf  aplicarRemitentesPersonales→applyPersonalSenders
                    MAX_REMITENTES_PERSONALES→MAX_PERSONAL_SENDERS  RemitentePersonal→PersonalSender  ResultadoAgregar→AddResult
                    AlmacenRemitentes→SenderStore (listar→list agregar→add quitar→remove; opción tope→limit)
                    AlmacenRemitentesEnMemoria→InMemorySenderStore  AlmacenRemitentesPrisma→PrismaSenderStore
                    contratoDeAlmacenRemitentes→senderStoreContract  CrearAlmacenRemitentes→CreateSenderStore
summary/*           LineaResumen→SummaryLine (remitente→sender)  ContenidoResumen→SummaryContent (requiereAccion→actionRequired
                      porResponder→toReply ordenados→sorted dudosos→uncertain)  ResumenGuardado→StoredSummary
                    (contenido→content creadoEn→createdAt)  DatosResumen→SummaryData (mailInsertadoId→insertedMailId
                      etiquetaId→labelId)  AlmacenResumenes→SummaryStore (ultimaEtiqueta→latestLabel guardar→save
                      mailsInsertados→insertedMails ultimos→latest)  AlmacenResumenesEnMemoria→InMemorySummaryStore
                    AlmacenResumenesPrisma→PrismaSummaryStore  contratoDeAlmacenResumenes→summaryStoreContract
                    CrearAlmacenResumenes→CreateSummaryStore  leerContenidoGuardado→readStoredContent
                    contenidoParaGuardar→toStoredContent  ContenidoGuardado→StoredContent  CLAVES_GUARDADAS→STORED_FOLDER_KEYS
                    contenidoDeResumen→buildSummaryContent  nombreDelRemitente→senderName  fechaLocal→localDate
                    armarResumen→buildSummary  ResumenArmado→BuiltSummary (texto→text)  nombreEtiquetaResumenes→summariesLabelName
                    fechaCorta→shortDate  textoDeLinea→lineText  textoDeOrdenados→sortedText  escaparHtml→escapeHtml
                    entregarResumen→deliverSummary  UsuarioDelResumen→SummaryUser (zonaHoraria→timeZone)
                    ultimosResumenes→latestSummaries  RESUMENES_EN_EL_PANEL→PANEL_SUMMARY_COUNT
                    procesarYResumir→processAndSummarize  DependenciasResumen→SummaryDeps  ResultadoCorrida→RunResult (resumen→summary)
evaluation/*        ArchivoEvaluacion→EvalFile  MailEvaluado→EvalMail (carpetaEsperada→expectedFolder)  CasoEtiquetado→LabeledCase
                    ErrorArchivoEvaluacion→EvalFileError  seleccionarParaEvaluar→selectForEvaluation  armarArchivo→buildEvalFile
                    leerArchivo→readEvalFile  ErrorArgumentos→CliArgsError  leerArgumentos→readCliArgs
                    numeroPositivo→positiveNumber  leerPrecios→readPrices  evaluarCasos→evaluateCases
                    ErrorEvaluacionCortada→EvaluationAbortedError  ResultadoCaso→CaseResult  Metricas→Metrics
                    (movidosPorError→wronglyMoved aciertos→hits)  calcularMetricas→computeMetrics  formatearReporte→formatReport
app/                Esqueleto→Skeleton (variante→variant)  SelectorIdioma→LanguageSelector (actual→current etiqueta→label
                      nombres→names accion→action)  VistaInicio→HomeView  BotonGoogle→GoogleButton  VistaLogin→LoginView
                    AvisoErrorLogin→LoginErrorNotice  procesarAhora→processNow  EstadoProcesamiento→ProcessingState
                    (estado→status mensaje→message)  agregarRemitente→addSender  quitarRemitente→removeSender
                    EstadoRemitente→AddSenderState  BotonCerrarSesion→SignOutButton  BotonConectarGmail→ConnectGmailButton
                    BotonProcesar→ProcessButton  FormularioRemitente→AddSenderForm  ConectarGmail→ConnectGmail (motivo→reason)
                    ListaMails→MailList  nombreRemitente→displaySender  VistaPanel→PanelView  VistaRemitentes→SendersView
                    VistaResumenes→SummariesView
```

**Claves de los textos** (`en.ts`/`es.ts`). Grupos:
- `inicio→home`
- `login`
- `panel`
- `correo→mail`
- `procesar→processNow`
- `carpetas→folders`: sus claves internas son claves de carpeta y cambian en la Tarea 5
- `resumen→summary`
- `remitentes→senders`
- `selector`

Claves:
```
lema→tagline entrar→signIn titulo→title subtitulo→subtitle errorGoogle→googleError continuarConGoogle→continueWithGoogle
redirigiendo→redirecting noPudimosConectar→couldNotConnect saludo→greeting resumenListo→summaryReady cerrarSesion→signOut
cerrandoSesion→signingOut avisoNuevo→connectNotice avisoReconectar→reconnectNotice avisoError→errorNotice
conectarGmail→connectGmail reconectarGmail→reconnectGmail permisos→permissions ultimosMails→latestMails sinMails→noMails
remitenteDesconocido→unknownSender boton→button procesando→processing sinNovedades→nothingNew ordene→sortedCount
dudosos→uncertain fallidos→failed errorConfiguracion→configError errorGenerico→genericError etiqueta→label asunto→subject
asuntoSinUrgentes→subjectNothingUrgent requiereAccion→actionRequired porResponder→toReply ordenados→sorted
nadaUrgente→nothingUrgent abrir→open ultimo→latest historial→history sinResumenes→noSummaries resumenCorto→shortSummary
noSePudoEntregar→couldNotDeliver explicacion→explanation agregar→add agregando→adding quitar→remove vacio→empty
emailInvalido→invalidEmail tope→limit nombres→names
```

**Prisma.** Modelos:
`Usuario→User`, `Sesion→Session`, `Cuenta→Account`, `Verificacion→Verification`,
`Carpeta→Folder`, `MailProcesado→ProcessedMail`, `Resumen→Summary`,
`RemitentePersonal→PersonalSender`. Se conservan todos los `@@map`.

Campos, con `@map` del nombre viejo:
- **Ya tenían `@map`** (solo cambia el nombre):
  - `emailVerificado→emailVerified`, `horaEntrada→workStartTime`, `zonaHoraria→timeZone`;
  - `creadoEn→createdAt`, `actualizadoEn→updatedAt`, `usuarioId→userId`;
  - `quedaEnBandeja→staysInInbox`, `idEnProveedor→externalId`, `hiloId→threadId`, `carpetaId→folderId`;
  - `quePide→ask`, `recibidoEn→receivedAt`, `procesadoEn→processedAt`, `resumenId→summaryId`;
  - `mailInsertadoId→insertedMailId`, `etiquetaId→labelId`.
- **Reciben `@map("<viejo>")` nuevo** (13):
  - `Usuario`: `nombre→name`, `imagen→image`, `idioma→language`;
  - `Carpeta`: `clave→key`, `activa→active`, `orden→position`;
  - `MailProcesado`: `confianza→confidence`, `plazo→deadline`, `movido→moved`, `remitente→sender`, `asunto→subject`;
  - `Resumen`: `fecha→date`, `contenido→content`.

Relaciones:
- `sesiones→sessions`, `cuentas→accounts`, `carpetas→folders`, `mailsProcesados→processedMails`;
- `resumenes→summaries`, `remitentesPersonales→personalSenders`;
- `usuario→user`, `carpeta→folder`, `resumen→summary`; `mails` queda igual.

Los nombres de índices y uniques salen de las columnas, así que no cambian. En el cliente, los
delegados y uniques compuestos quedan así: `db.user`, `db.folder`, `db.processedMail`,
`db.summary`, `db.personalSender`, `userId_key`, `userId_mailId`, `userId_email`.

**Fuera de la tabla del codemod** (cambian en la Tarea 5):
- las 7 claves de carpeta usadas como nombre de propiedad;
- `CLAUDE_MODELO_CLASIFICACION`, que es `process.env.X`.

- [ ] **Step 1: Inventario y detector**
  - Copiar `inventario.cjs` a `$W/tools/` y correrlo → `$W/reports/identifiers.tsv`.
  - Escribir `$W/tools/spanish.cjs`. Arma un vocabulario inglés con las palabras de
    identificadores y JSDoc de los `.d.ts` de `typescript/lib`, `@types/node`,
    `@types/react`, `next`, `zod`, `better-auth` y `@anthropic-ai/sdk`.
    - **Modo `--identifiers`.** Parte cada identificador en palabras: camelCase, `_` y
      MAYÚSCULAS. Marca el que tenga una palabra fuera del vocabulario, una palabra de una
      lista corta de palabras funcionales españolas (`de`, `del`, `la`, `el`, `los`, `las`,
      `en`, `con`, `sin`, `por`, `para`, `que`, `al`, `un`, `una`) o un carácter no ASCII.
    - **Modo `--texts`.** Lo mismo sobre comentarios y strings.

- [ ] **Step 2: Armar `$W/mapping.tsv`** (`viejo<TAB>nuevo[<TAB>ruta]`)
  - Recorrer **todo** `identifiers.tsv`, no solo lo marcado. Las palabras que existen en los
    dos idiomas con otro sentido (por ejemplo `actual` o `valor`) solo se ven a ojo.
  - Las tablas de arriba son vinculantes; el resto sigue el glosario del spec.
  - Una fila con ruta pisa la global para ese archivo. Así se resuelven las palabras con dos
    sentidos (`correo` es el grupo de textos y también la variable de un conector).
  - Ningún destino puede ser palabra reservada: `ts.stringToToken(nombre)` no puede ser un keyword.

- [ ] **Step 3: Escribir `$W/tools/rename.cjs`**
  - **`--check`.** Por archivo, informa cada `viejo→nuevo` en el que `nuevo` ya aparece en
    ese archivo, y cada par de viejos que van al mismo nuevo.
  - **Sin flags.** Renombra cada nodo `Identifier` cuyo texto esté en la tabla: nombres de
    tag y de atributo JSX, claves, shorthand, imports y tipos. Aplica de atrás hacia adelante.
  - **`--strings`.** Lista los string literals cuyo contenido es un identificador de la tabla.

- [ ] **Step 4: Choques.** `node $W/tools/rename.cjs $W/mapping.tsv --check`.
  - Revisar cada choque: o se elige otro destino para ese archivo, o se acepta con su motivo
    en `$W/collisions-allowed.tsv`. Ejemplo de choque aceptable: `Array.from` frente a la
    variable `de`.
  - Expected: 0 choques sin revisar.

- [ ] **Step 5: Prisma, a mano según la tabla**
  - `npx prisma validate` → válido.
  - Chequeo 7 → `No difference detected`, exit 0. Si da cualquier otra cosa, **parar**: falta
    un `@map`.
  - `rm -rf src/generated/prisma && npx prisma generate` → cliente generado.

- [ ] **Step 6: Codemod.** `node $W/tools/rename.cjs $W/mapping.tsv` → `N identifiers renamed in M files`.

- [ ] **Step 7: Better Auth** (`src/lib/auth/auth.ts`)
  - Borrar los cuatro `modelName` y el bloque `user.fields`: ahora coinciden con los nombres
    por defecto.
  - Quedan `user.additionalFields` (`workStartTime`, `timeZone`, `language`), que ya renombró
    el codemod, y `account.encryptOAuthTokens: true`.

- [ ] **Step 8: Nombres escritos como string**
  - `node $W/tools/rename.cjs $W/mapping.tsv --strings` → revisar cada uno. Se renombran:
    - tipos indexados y `Pick<…, "…">` (`Textos["inicio"]` → `Texts["home"]`);
    - `this.name = "…"` de los errores;
    - `toHaveProperty("…")`;
    - las claves de flags de la consola: `"cantidad"→"count"`, `"dias"→"days"`,
      `"precio-entrada"→"input-price"`, `"precio-cache-leida"→"cache-read-price"`,
      `"precio-salida"→"output-price"`, más las que el codemod renombró como propiedad
      (`modelo`, `idioma`, `reemplazar`).
  - Se dejan tal cual, porque son formato fijado en la Tarea 2: `"carpeta"`, `"confianza"`,
    `"quePide"`, `"plazo"` del pedido a Claude, y las claves de `STORED_FOLDER_KEYS`/`StoredContent`.
  - Los 3 ids de HTML: `remitentes-titulo→senders-title`, `resumen-ultimo→summary-latest` y
    `resumen-historial→summary-history` (en `id` y en `aria-labelledby`).

- [ ] **Step 9: Golden de vistas, solo ids**
  - PowerShell: `npx vitest run test/golden/views.test.tsx -u`.
  - `git diff -U0 test/golden/snapshots/views.*` → solo líneas que difieren en esos 3 ids
    (verificarlo con un script que borre los ids y compare).

- [ ] **Step 10: Verificar**
  - `node $W/tools/tokens.cjs HEAD --allow Identifier,StringLiteral --expect-structural src/lib/auth/auth.ts`
    → exit 0. Cada `StringLiteral` del reporte está en la lista del Step 8. El diff de
    `auth.ts` (bloque borrado) se revisa a mano.
  - `node $W/tools/spanish.cjs --identifiers` → nada fuera de las claves de carpeta (Tarea 5)
    y la variable de entorno.
  - Chequeo completo de la Tarea 4 → todo en verde, goldens idénticos salvo los ids.

- [ ] **Step 11: Commit**
```bash
git add -A && git commit -m "refactor: rename identifiers, Prisma models and fields to English"
```

### Task 5: Valores de contrato en inglés, con su migración

**Files:**
- Create:
  - `src/lib/ai/wire.ts`, `src/lib/ai/wire.test.ts`;
  - `prisma/migrations/<UTC yyyyMMddHHmmss>_english_contract_values/migration.sql`.
- Modify:
  - `src/lib/ai/claude-classifier.ts` (y su test), `src/lib/summary/stored-content.ts` (y su test);
  - `src/lib/processing/folders.ts` (y su test), `src/lib/processing/prisma-store.ts` (y su `.int.test`);
  - `src/lib/i18n/languages.ts` (y su test), `src/lib/i18n/texts/{en,es}.ts`;
  - `scripts/eval/*.ts`, `.env.example`.
- Modify: todo archivo que use un valor viejo. El compilador los marca cuando cambian las uniones.

**Interfaces:**
- Consumes: nombres de la Tarea 4; `readStoredContent`/`toStoredContent` de la Tarea 2.
- Produces:
  - `type WireConfidence = "alta" | "media" | "baja"`;
  - `toWireFolderKey(key: string): string` y `fromWireFolderKey(wire: string): string`. Una
    clave desconocida pasa igual;
  - `fromWireConfidence(wire: WireConfidence): Confidence`;
  - `parseFolderKey(value: string): FolderKey`, que tira si no la conoce;
  - `readStoredContent(json: unknown): SummaryContent`, que acepta las formas v1 y v2.
    `toStoredContent` desaparece: se guarda el `SummaryContent` tal cual (v2).

- [ ] **Step 1: Contar antes.** `node --env-file=.env $W/tools/db-counts.mjs > $W/reports/db-before.txt`.

- [ ] **Step 2: Escribir los tests (RED)**
  - **`wire.test.ts`**:
    - `translates every folder key to the wire and back`: los 7 pares del spec, ida y vuelta;
    - `passes unknown keys through`;
    - `translates confidence`: `alta→high`, `media→medium`, `baja→low`.
  - **`claude-classifier.test.ts`**:
    - `maps every wire answer`: tabla con las 7 claves y las 3 confianzas en la respuesta
      falsa → valores internos ingleses;
    - una clave fuera de las pedidas → `{ folder: null, confidence: "low", ask: "", deadline: null }`;
    - `explains the renamed model variable`: sin `CLAUDE_CLASSIFICATION_MODEL`, el error
      contiene `CLAUDE_CLASSIFICATION_MODEL` y `CLAUDE_MODELO_CLASIFICACION`.
  - **`stored-content.test.ts`**:
    - `reads a summary saved before the rename`: el literal v1 de la Tarea 2 (con
      `carpeta: null` y `ordenados: { "informativo": 2, "notificaciones": 5 }`) →
      `SummaryContent` con claves y valores ingleses;
    - `reads the new shape`;
    - `rejects an unknown shape`.
  - **`folders.test.ts`**: `parseFolderKey` acepta las 7 y rechaza `"requiere_accion"`, con
    un mensaje que menciona `npx prisma migrate deploy`.
  - **`prisma-store.int.test.ts`**: `refuses folder rows with unknown keys`. Para un usuario
    de test se inserta una fila `carpetas` con `key: "requiere_accion"`; `ensureFolders`
    tira, y no se crea ninguna fila nueva.
  - **`languages.test.ts`**: `LANGUAGE_COOKIE === "inboxa-language"`.
    **`server.test.ts`**: `ignores the old language cookie`. Con solo `inboxa-idioma=es` y
    el perfil en `"en"` → `getLanguage()` es `"en"`.

- [ ] **Step 3: Correr los tests nuevos** → FAIL, por las razones esperadas: falta `wire.ts`,
  siguen los valores viejos, falta el guard, falta el mensaje.

- [ ] **Step 4: Implementar**
  - **Uniones y defaults según la tabla del spec:**
    - `FolderKey`, `Confidence`, `Action`;
    - `ProcessingState.status`, `RecentMailsResult.status`, `AddSenderState.status`;
    - `AddResult`, `RunResult.summary`, `ConnectGmail.reason`, `Skeleton.variant`.
    - Seguir los errores de `tsc` hasta 0.
  - **`wire.ts`.** En `ClaudeClassifier.classify`:
    - las carpetas se pasan a wire antes de `instructions(...)` y del enum;
    - la confianza se arma con `["alta", "media", "baja"]`, en ese orden;
    - la salida vuelve con `fromWireFolderKey`/`fromWireConfidence`.
    - `instructions.ts` no cambia: sigue imprimiendo `- \`${f.key}\`: ${f.description}.`
  - **`stored-content.ts`:**
    - lector v2: esquema de `SummaryContent`;
    - lector v1: el de la Tarea 2, con `LEGACY_FOLDER_KEYS` (español → inglés, constante
      privada, aparte de `wire.ts`: tienen vidas distintas);
    - detecta v1 por la clave `"requiereAccion"`.
  - **`PrismaProcessingStore`:** cambiar el cast `as FolderKey` por `parseFolderKey(...)`.
  - **`texts/{en,es}.ts`:** las claves de `folders`, con `satisfies Record<FolderKey, string>`.
  - **Variable de entorno.** `process.env.CLAUDE_CLASSIFICATION_MODEL`, con este mensaje:
    `Missing CLAUDE_CLASSIFICATION_MODEL (it used to be called CLAUDE_MODELO_CLASIFICACION; see .env.example).`
    Actualizar `.env.example`.
  - **Cookie.** `LANGUAGE_COOKIE = "inboxa-language"`.
  - **Rutas de evaluación.** `evals/classification/mails.local.json` y `evals/classification/results`.

- [ ] **Step 5: Correr los tests nuevos y los goldens** → PASS, con `claude-request.*`,
  `summary-email.*`, `texts.*` y `views.*` idénticos.

- [ ] **Step 6: Restos de valores viejos**
  - Buscar en `src scripts test`:
    `grep -rnE "requiere_accion|por_responder|informativo|administracion|notificaciones|\"(alta|media|baja|mover|marcar|nada|inicial|reconectar|agregado|ya-estaba|tope|entregado|sin-mails|fallo|nuevo|pagina|bloque)\"|CLAUDE_MODELO_CLASIFICACION|inboxa-idioma|evals/clasificacion"`.
  - Solo puede quedar en `wire.ts`, en `LEGACY_FOLDER_KEYS` y el literal v1 de los tests, en
    el prompt de `instructions.ts`, en el mensaje de la variable y en los tests que prueban lo
    legado.

- [ ] **Step 7: Migración de datos.** Es la única que toca la base de dev del autor, que
  aprobó este diseño.
  - **`migration.sql`**: dos `UPDATE`.
    - Primero: `carpetas.clave` con `CASE` de las 5 claves que cambian, con
      `WHERE clave IN (...)`.
    - Segundo: `mails_procesados.confianza`, de `alta`/`media`/`baja` a `high`/`medium`/`low`.
    - Abajo, en un comentario: el SQL inverso, y que para volver atrás se agrega una
      migración nueva con ese SQL.
  - Chequeo 7 → todavía vacío: la migración no cambia el esquema.
  - `npx prisma migrate deploy` → `1 migration applied`.
  - `npx prisma migrate status` → `Database schema is up to date`.
  - `node --env-file=.env $W/tools/db-counts.mjs > $W/reports/db-after.txt` y comparar con
    `db-before.txt`:
    - totales iguales;
    - cada cantidad por clave vieja aparece con su clave nueva;
    - ninguna clave ni confianza vieja.

- [ ] **Step 8: Archivo de evaluación**
  - `$W/tools/convert-eval.ts`, con `npx tsx`:
    - lee `evals/clasificacion/mails.local.json`;
    - traduce claves (`carpetas→folders`, `clave→key`, `descripcion→description`, `de→from`,
      `asunto→subject`, `fecha→date`, `cuerpo→body`, `carpetaEsperada→expectedFolder`) y
      valores de carpeta;
    - escribe `evals/classification/mails.local.json`, y se niega si ya existe;
    - lo vuelve a leer con `readEvalFile`.
  - Imprime solo:
    - la cantidad de mails antes y después (iguales);
    - `same ids in the same order: true`;
    - el histograma de `expectedFolder` contra el viejo traducido (igual), con los `null`
      incluidos;
    - `readEvalFile: N cases, M unlabeled`.
  - El original no se toca: queda de respaldo.

- [ ] **Step 9: Chequeo completo de la Tarea 5** → todo en verde, con los tests nuevos sumados.

- [ ] **Step 10: Commit**
```bash
git add -A && git commit -m "refactor: English contract values with a data migration and a legacy summary reader"
```

### Task 6: Traducir comentarios, títulos de tests, logs, errores y salida de consola

**Files:**
- Modify: todos los `.ts/.tsx/.mts/.mjs` versionados salvo `src/generated/`.
- Modify: comentarios de `prisma/schema.prisma`, y de `.gitignore` si tiene en español.
- Nunca: `prisma/migrations/**`.

**Interfaces:**
- Consumes: el código final de la Tarea 5.
- Produces: solo cambios dentro de comentarios y strings.

- [ ] **Step 1: Escribir `$W/tools/extract-texts.cjs`** → `$W/texts.jsonl`, con `{id, file,
  kind, start, end, text}`.
  - Incluye cada comentario (`//`, `/* */`, JSDoc y los de adentro de JSX) y cada string o
    template que `spanish.cjs --texts` marca.
  - No toma:
    - los valores de `src/lib/i18n/texts/es.ts`;
    - el template del prompt y `RESPONSE_LANGUAGE.es` de `instructions.ts`, ni el template de
      `mailAsText`;
    - `"(sin texto)"` y `"\n[…recortado]"`;
    - las `description` de `DEFAULT_FOLDERS`;
    - `wire.ts`;
    - `LEGACY_FOLDER_KEYS` y las claves v1 de `stored-content.ts`.

- [ ] **Step 2: Traducir** en tandas de ~100, a `$W/translations.jsonl` (`{id, text}` o `KEEP`).
  - `KEEP` para los datos de ejemplo que hacen de mail real y para los marcadores de cita en
    español de los tests de `prepare-mail`.
  - Los títulos de tests describen el comportamiento en inglés, con los nombres nuevos.
  - Los logs conservan su prefijo, traducido (`[ia]` → `[ai]`, `[idioma]` → `[i18n]`).
  - Si un comentario o mensaje nombra un identificador, una ruta, un comando o un valor
    viejo, la traducción usa el nuevo.

- [ ] **Step 3: Escribir y correr `$W/tools/apply-texts.cjs`.**
  - Aplica de atrás hacia adelante.
  - Aborta si un template traducido no conserva exactamente las mismas expresiones `${…}` en
    el mismo orden.
  - Expected: `N replaced, 0 aborted`.

- [ ] **Step 4: Comentarios fuera de TypeScript, a mano.** `prisma/schema.prisma`, con rutas
  y valores nuevos, y `.gitignore`.

- [ ] **Step 5: Tests que comparan mensajes traducidos.** Correr la suite; donde un test
  compara un mensaje de error o de log, copiar el texto nuevo exacto. No se toca ninguna
  aserción que no sea de texto.

- [ ] **Step 6: Verificar**
  - `node $W/tools/tokens.cjs HEAD --allow StringLiteral,Template` → exit 0, con
    `Identifier: 0`.
  - `node $W/tools/spanish.cjs --texts` → solo los lugares permitidos de la lista de Global Constraints.
  - Chequeo completo de la Tarea 6 → todo en verde, goldens idénticos.

- [ ] **Step 7: Commit**
```bash
git add -A && git commit -m "refactor: translate comments, test names, logs and errors to English"
```

### Task 7: Documentación

**Files:**
- Modify: `CLAUDE.md`, `README.md`, `README.es.md`, `.env.example` (comentarios), `AGENTS.md`
  (solo si nombra rutas viejas).
- Move: `docs/privacidad.md` → `docs/privacy.md` (inglés).
- Create: `docs/privacy.es.md` (español, con nombres nuevos).

- [ ] **Step 1: `CLAUDE.md` en inglés**
  - Las mismas reglas, con rutas, nombres y comandos nuevos.
  - La regla de idioma queda así: "Code, comments, logs, internal errors, docs and commits
    are in English. Reply to the author in Spanish and explain the why of each decision: the
    author is learning."
  - Una sección corta, "Deliberately not English", con lo que queda en español y por qué:
    - la base (`@map`);
    - `src/lib/ai/wire.ts` y el prompt;
    - el lector legado de resúmenes.

- [ ] **Step 2: Privacidad.**
  - `git mv docs/privacidad.md docs/privacy.md` y traducirlo.
  - `docs/privacy.es.md` en español, con los nombres nuevos.
  - Actualizar todo enlace a `docs/privacidad.md`.

- [ ] **Step 3: READMEs.**
  - Comandos: `test:integration`, `eval:export -- --email … [--count] [--days] [--replace]`,
    `eval:classification -- --model … [--language] [--input-price …]`.
  - Rutas y la variable `CLAUDE_CLASSIFICATION_MODEL`.

- [ ] **Step 4: Verificar.**
  - `grep -rnE "privacidad\.md|lib/(correo|ia|idioma|procesamiento|remitentes|resumen|evaluacion)|CLAUDE_MODELO|test:integracion|eval:(exportar|clasificacion)|--(cantidad|dias|reemplazar|modelo|precio)" --include=*.md . | grep -v docs/superpowers | grep -v node_modules`
    → solo la mención histórica en la sección "Deliberately not English", si la hay.
  - `npm run lint` → 0 problemas.

- [ ] **Step 5: Commit**
```bash
git add -A && git commit -m "docs: English CLAUDE.md, privacy notes and READMEs"
```

### Task 8: Cierre

**Files:** Delete `test/golden/texts.test.ts`, `test/golden/views.test.tsx` y sus snapshots.

- [ ] **Step 1: Borrar los goldens que solo servían para el renombre** (textos y vistas).
  Quedan `claude-request` y `summary-email`.
- [ ] **Step 2: Chequeo completo final.** Además:
  - `npx prisma migrate status` → al día;
  - `node $W/tools/spanish.cjs --identifiers` y `--texts` → solo lo permitido;
  - `db-counts` igual a `db-after.txt`.
- [ ] **Step 3: Commit**
```bash
git add -A && git commit -m "test: keep only the goldens that guard what leaves the app"
```
- [ ] **Step 4: Memoria** (fuera del repo). Actualizar `inboxa-roadmap.md` con:
  - código en inglés desde este PR;
  - el prompt sigue en español (PR aparte con evaluación);
  - la base mantiene nombres en español vía `@map`.

**Prueba manual para el autor** (va en el mensaje final y en el PR):
1. En `.env`, renombrar `CLAUDE_MODELO_CLASIFICACION=` a `CLAUDE_CLASSIFICATION_MODEL=`, con
   el mismo valor.
2. Reiniciar `npm run dev`, y `db:studio` si lo usa. Recargar el panel: las pestañas viejas
   tienen ids de Server Actions viejos.
3. En `/panel`:
   - los resúmenes viejos se ven igual que antes;
   - los remitentes personales siguen; agregar y quitar uno.
4. "Procesar ahora":
   - funciona y aparece un resumen nuevo;
   - en Gmail no aparecen etiquetas `Inboxa/…` duplicadas.
5. El selector de idioma funciona. La primera vez puede volver al idioma del perfil, porque
   la cookie cambió de nombre.
6. Opcional, ~1 centavo: `npm run eval:classification -- --model claude-haiku-5-5`. El
   resultado tiene que parecerse al último (38/50, 0 movidos por error).
7. Cuando todo ande, borrar `evals/clasificacion/` (es el respaldo viejo).
