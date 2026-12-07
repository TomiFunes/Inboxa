# Fase 3a — Clasificar y ordenar: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El botón "Procesar ahora" del panel clasifica con Claude los mails nuevos de la bandeja
de entrada, etiqueta las conversaciones y mueve solo las clasificadas con confianza alta.

**Architecture:** Se suman tres módulos al núcleo:
- `src/lib/ia/`: preparación del mail y `Clasificador`. Es el único lugar que importa el SDK de
  Anthropic.
- `src/lib/procesamiento/`: el orquestador `procesarBandeja` y el almacén en la base.
- El contrato `MailConnector` pasa a trabajar por conversación.

Todo se inyecta (conector, clasificador, almacén, reloj), así que el orquestador se testea con
dobles en memoria.

**Tech Stack:** Next.js 16 (Server Actions), TypeScript estricto, Prisma 7 + Neon,
`@anthropic-ai/sdk` (`messages.parse` + `zodOutputFormat`), `zod`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-clasificacion-y-resumen-design.md`. Este plan cubre
la parte **PR 3a**; el resumen, los enlaces y la evaluación son el PR 3b.

## Global Constraints

- Rama `feat/clasificacion-ia`; nunca hacer commit en `main`. Conventional Commits, en español.
  Cada commit termina con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Todo cambio lleva tests (TDD). Antes de terminar: `npm test`, `npm run lint`, `npm run build`.
  Si se toca la base: también `npm run test:integracion`.
- Modelo: variable `CLAUDE_MODELO_CLASIFICACION`, obligatoria. Si falta, se lanza un error claro.
  En `.env.example` va `CLAUDE_MODELO_CLASIFICACION=claude-opus-5-5`. Ningún ID de modelo queda
  escrito en `src/`.
- Credencial: `ANTHROPIC_API_KEY`, que el cliente del SDK lee solo. Nunca se escribe en el código.
- `output_config: { effort: "low" }`, sin parámetro `thinking` (en Opus 5.5 no se puede apagar)
  y sin `temperature`.
- Las instrucciones fijas van en `system` con `cache_control: { type: "ephemeral" }` y deben
  superar los 512 tokens.
- A la IA le llegan solo `de`, `asunto`, `fecha` y el cuerpo preparado (sin respuestas citadas
  ni firma), con un tope de **4000** caracteres y la marca `[…recortado]`.
- En la base **no** se guarda el cuerpo del mail.
- Ventana de **72 h**, tope de **200** mails por corrida. El primer mail se clasifica solo; el
  resto, de a **5** en paralelo.
- Etiquetas en Gmail: `Inboxa/<nombre visible>`. El nombre visible sale de
  `textosDe(idioma).carpetas[clave]`, en el **idioma del perfil** (`Usuario.idioma`), no en el de
  la cookie. Las etiquetas viven en Gmail aunque el usuario no esté. `Carpeta` **no** guarda el
  nombre (spec de idiomas, sección "Impacto en la Fase 3").
- Si el idioma del perfil cambió, la corrida siguiente **renombra** las etiquetas existentes
  (por `idEnProveedor`) en lugar de crear otras.
- "Qué pide" y el plazo los escribe la IA en el idioma del perfil.
- Todo texto visible sale de `src/lib/idioma/textos/`: `en.ts` es la fuente de verdad y `es.ts`
  usa `satisfies`. ESLint `react/jsx-no-literals` lo verifica. Las vistas reciben `textos`, y
  sus tests usan `textosDe("en")` y al menos uno con `"es"`.
- El núcleo (`src/lib/ia`, `src/lib/procesamiento`, `src/app`) no importa nada de
  `@/lib/correo/gmail/*` ni de `better-auth`. `@anthropic-ai/sdk` solo se importa en
  `src/lib/ia/**`, y lo verifica ESLint.
- Antes de escribir código de Next (Server Action, `maxDuration`), leer la guía en
  `node_modules/next/dist/docs/`.
- Los comentarios, logs y errores internos van en español.

## Review Focus

1. **Varios mensajes de la misma conversación en la ventana:** se clasifica solo el más nuevo y
   la conversación recibe una sola acción (test en la Tarea 6).
2. **Segunda corrida inmediata:** no vuelve a clasificar nada ni toca Gmail, salvo para listar
   (test en la Tarea 6).
3. **La IA falla en un mail (rate limit, 5xx):** los demás siguen; el que falló no se registra y
   la corrida siguiente lo reintenta (test en la Tarea 6).
4. **Mail sin texto útil** (vacío, solo una cita o solo la firma): igual se clasifica, con el
   cuerpo `(sin texto)` (test en la Tarea 3).
5. **La etiqueta `Inboxa/…` en Gmail ya no coincide con la base:**
   - El usuario la borró a mano: la corrida siguiente la recrea, en lugar de fallar en cada
     mail.
   - El usuario la renombró, o cambió el idioma del perfil: la corrida la renombra a su nombre
     correcto y conserva los mails etiquetados.

   Para eso, `asegurarCarpeta` (Tarea 2) se llama en **cada** corrida y se actualiza
   `idEnProveedor` (tests en las Tareas 2 y 6). Es un ajuste al spec, que decía "solo si está
   vacío"; el spec se actualiza en la Tarea 1.

---

### Task 1: Tablas `Carpeta` y `MailProcesado`

**Files:**
- Modify: `prisma/schema.prisma` (agregar los modelos y las relaciones en `Usuario`)
- Create: migración con `npm run db:migrate -- --name clasificacion`
- Modify: `docs/superpowers/specs/2026-12-07-clasificacion-y-resumen-design.md`. Cambiar la línea
  "`asegurarCarpetas` llama a `crearCarpeta` solo si `idEnProveedor` está vacío" por "en cada
  corrida llama a `asegurarCarpeta({ id: idEnProveedor, nombre })` y actualiza `idEnProveedor`;
  así se recrea una etiqueta borrada a mano y se renombra si cambió el idioma". En la tabla de
  carpetas del spec, anotar que el nombre depende del idioma del perfil y que `Carpeta` no guarda
  `nombre` (remitir al spec de idiomas).

**Interfaces:**
- Produces:
  - `Carpeta { id uuid(7), usuarioId, clave, activa @default(true), quedaEnBandeja @default(false), orden Int, idEnProveedor String?, creadoEn }`,
    **sin `nombre`**: sale de los diccionarios según el idioma,
    con `@@unique([usuarioId, clave])` y `@@map("carpetas")`.
  - `MailProcesado { id uuid(7), usuarioId, mailId, hiloId, carpetaId String? (relación con Carpeta, onDelete SetNull), confianza String, quePide String, plazo String?, movido Boolean, remitente String, asunto String, recibidoEn DateTime, procesadoEn @default(now()) }`,
    con `@@unique([usuarioId, mailId])`, `@@index([usuarioId, hiloId])` y
    `@@map("mails_procesados")`.
  - Las columnas en snake_case con `@map`, como el resto del esquema. Las relaciones con
    `Usuario` llevan `onDelete: Cascade`.

- [ ] **Step 1:** Agregar los dos modelos al esquema, con un comentario arriba de cada uno que
  explique para qué existe. En `MailProcesado`, el comentario tiene que decir que el cuerpo no
  se guarda, a propósito.
- [ ] **Step 2:** Correr `npm run db:migrate -- --name clasificacion`.
  Esperado: "Your database is now in sync" y el cliente regenerado.
- [ ] **Step 3:** Correr `npm run build`. Esperado: compila.
- [ ] **Step 4:** Commit: `feat: agregar tablas de carpetas y mails procesados`, que incluye la
  migración y el ajuste del spec.

### Task 2: El conector trabaja por conversación

**Files:**
- Modify: `src/lib/correo/tipos.ts`, `src/lib/correo/en-memoria.ts`,
  `src/lib/correo/gmail/gmail-connector.ts`
- Test: `src/lib/correo/en-memoria.test.ts`, `src/lib/correo/gmail/gmail-connector.test.ts`

**Interfaces:**
- Produces, en `MailConnector`, en lugar de `moverACarpeta`:
  - `moverConversacionACarpeta(hiloId: string, carpetaId: string): Promise<void>`: agrega la
    carpeta y quita la bandeja de entrada a **todos** los mensajes de la conversación.
  - `marcarConversacionConCarpeta(hiloId: string, carpetaId: string): Promise<void>`: agrega la
    carpeta y no toca la bandeja de entrada.
- Produces, en `MailConnector`, en lugar de `crearCarpeta`:
  `asegurarCarpeta({ id, nombre }: { id: string | null; nombre: string }): Promise<Carpeta>`.
  1. Si `id` existe en el proveedor: si el nombre difiere, la renombra. Devuelve esa carpeta.
  2. Si no (`id` null o borrada): busca por nombre, sin distinguir mayúsculas, y devuelve esa.
  3. Si tampoco existe, la crea.
  - En Gmail: `labels.list`, `labels.patch` (`{ name }`) y `labels.create`.
- `ConectorEnMemoria` aplica las operaciones a todos los mails con ese `hiloId`, y lanza un
  error si el hilo o la carpeta no existen. Agrega dos ayudas solo para tests:
  - `borrarCarpeta(id)`.
  - `carpetas()`, que lista `{id, nombre}`.

  `carpetasDe(mailId)` sigue igual.

- [ ] **Step 1: Tests de `en-memoria` que fallan**
  - Reemplazar los tests de `moverACarpeta`.
  - `"moverConversacionACarpeta mueve todos los mensajes del hilo"`: dos mails con `hiloId: "h1"`
    y uno con `"h2"`, todos en `INBOX`. Después de mover `h1`, los dos de `h1` tienen
    `[carpeta.id]` sin `INBOX`, y el de `h2` sigue con `["INBOX"]`.
  - `"marcarConversacionConCarpeta deja el hilo en la bandeja"`: `carpetasDe` contiene `"INBOX"`
    y `carpeta.id`, sin duplicados si se marca dos veces.
  - `"falla con un hilo inexistente"`: `rejects.toThrow()`.
  - Reemplazar los tests de `crearCarpeta` por los de `asegurarCarpeta`:
    - `"sin id, crea la carpeta"`.
    - `"sin id, devuelve la existente con el mismo nombre (sin distinguir mayúsculas)"`.
    - `"con id y otro nombre, la renombra y conserva el id y los mails"`.
    - `"con un id borrado, la recrea"`.
- [ ] **Step 2: Tests de Gmail que fallan**, con el `fetch` falso que ya usan los tests:
  - `"asegurarCarpeta renombra con labels.patch"`:
    - `labels.list` devuelve `{ id: "Label_9", name: "Inboxa/Informativo" }`.
    - Se llama con `{ id: "Label_9", nombre: "Inboxa/Informational" }`.
    - Resultado esperado: un PATCH a `…/labels/Label_9` con `{ name: "Inboxa/Informational" }`.
  - `"asegurarCarpeta con el mismo nombre no escribe nada"`: solo hay un GET.
  - `"asegurarCarpeta con id inexistente busca por nombre o crea"`: reutilizar los tests
    actuales de `crearCarpeta`.
  - `"moverConversacionACarpeta llama a threads/{id}/modify"`: un POST a
    `…/users/me/threads/h%2F1/modify` (el ID va codificado) con
    `{ addLabelIds: ["Label_9"], removeLabelIds: ["INBOX"] }`.
  - `"marcarConversacionConCarpeta no quita INBOX"`: cuerpo `{ addLabelIds: ["Label_9"] }`, sin
    `removeLabelIds`.
  - Borrar los tests de `moverACarpeta`.
- [ ] **Step 3:** Correr
  `npx vitest run src/lib/correo/en-memoria.test.ts src/lib/correo/gmail/gmail-connector.test.ts`.
  Esperado: FAIL (los métodos no existen).
- [ ] **Step 4:** Implementar en `tipos.ts` (contrato y JSDoc), `en-memoria.ts` y
  `gmail-connector.ts`. En Gmail, el endpoint es `/threads/{id}/modify`.
- [ ] **Step 5:** Correr `npm test` y `npm run lint`. Esperado: todo en verde, sin referencias a
  `moverACarpeta` ni a `crearCarpeta`.
- [ ] **Step 6:** Commit: `feat: operar el correo por conversación en MailConnector`.

### Task 3: Preparar el mail para la IA

**Files:**
- Create: `src/lib/ia/preparar-mail.ts`
- Test: `src/lib/ia/preparar-mail.test.ts`

**Interfaces:**
- Consumes: `Mail` de `@/lib/correo/tipos`.
- Produces:
  - `type MailParaIA = { de: string; asunto: string; fecha: Date; cuerpo: string }`.
  - `prepararMail(mail: Mail): MailParaIA`.
  - `const LARGO_MAXIMO_CUERPO = 4000`.

- [ ] **Step 1: Tests que fallan** (`prepararMail`):
  - `"quita las líneas citadas con >"`: `"Dale, va.\n> Hola\n> ¿Venís?"` → `"Dale, va."`.
  - `"corta en 'El … escribió:'"`: todo lo que sigue a `"El lun, 1 dic 2026 a las 10:00, Ana <a@x.com> escribió:"` desaparece. Lo mismo para `"On Mon, Dec 1, 2026 at 10:00 AM Ana <a@x.com> wrote:"`, `"-----Original Message-----"` y un bloque que empieza con `"De: "` seguido en la línea siguiente por `"Enviado: "`.
  - `"quita la firma después de '-- '"`: `"Hola\n-- \nAna\nGerente"` → `"Hola"`.
  - `"recorta a 4000 caracteres y lo marca"`: un cuerpo de 5000 `"a"` da 4000 `"a"` seguidos de `"\n[…recortado]"`.
  - `"un mail sin texto útil queda como '(sin texto)'"`: `""` y `"> solo cita"` dan `cuerpo === "(sin texto)"`.
  - `"conserva de, asunto y fecha"` y `"no incluye extracto ni carpetas"`: `Object.keys` da exactamente `["de","asunto","fecha","cuerpo"]`.
- [ ] **Step 2:** Correr `npx vitest run src/lib/ia/preparar-mail.test.ts`. Esperado: FAIL.
- [ ] **Step 3:** Implementar con funciones chicas:
  - Primero cortar en el primer marcador de cita o firma.
  - Después filtrar las líneas que empiezan con `>`.
  - Después `trim` y recortar.
  - Cada regex lleva un comentario con un ejemplo del texto que reconoce.
- [ ] **Step 4:** Correr el test. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: preparar el mail para la IA sin citas ni firma`.

### Task 4: Clasificador con Claude

**Files:**
- Modify: `package.json` (`npm install @anthropic-ai/sdk zod`, con la versión de `zod` que pide
  el helper `@anthropic-ai/sdk/helpers/zod`), `.env.example`, `eslint.config.mjs`
- Create: `src/lib/ia/clasificador.ts` (tipos, interfaz y `ClasificadorFalso`),
  `src/lib/ia/clasificador-claude.ts`, `src/lib/ia/instrucciones.ts` (prompt de sistema)
- Create: `src/lib/procesamiento/carpetas.ts` (va acá porque el prompt y el almacén la usan)
- Modify: `src/lib/idioma/textos/en.ts` y `es.ts`: grupo nuevo
  `carpetas: Record<ClaveCarpeta, string>`.
  - En español, los nombres de la tabla del spec.
  - En inglés: "Action required", "To reply", "FYI", "Admin", "Notifications",
    "Newsletters & promotions".
- Test: `src/lib/ia/clasificador-claude.test.ts`, `src/lib/procesamiento/carpetas.test.ts`

**Interfaces:**
- Produces:
  - En `carpetas.ts`:
    ```ts
    type ClaveCarpeta = "requiere_accion" | "por_responder" | "informativo" | "administracion" | "notificaciones" | "newsletters";
    type DefinicionCarpeta = { clave: ClaveCarpeta; descripcion: string; quedaEnBandeja: boolean; orden: number }; // sin nombre
    const CARPETAS_POR_DEFECTO: readonly DefinicionCarpeta[]; // en el orden de la tabla del spec
    function nombreDeCarpeta(clave: ClaveCarpeta, idioma: Idioma): string; // textosDe(idioma).carpetas[clave]
    function nombreDeEtiqueta(clave: ClaveCarpeta, idioma: Idioma): string; // "Inboxa/" + nombreDeCarpeta
    ```
    `descripcion` es el criterio que lee la IA (por ejemplo, Administración: "facturas, pagos,
    RR. HH."; Notificaciones: "avisos automáticos de sistemas y alertas"). Solo
    `requiere_accion` tiene `quedaEnBandeja: true`.
  - En `clasificador.ts`:
    ```ts
    type Confianza = "alta" | "media" | "baja";
    type Clasificacion = { carpeta: string | null; confianza: Confianza; quePide: string; plazo: string | null };
    type CarpetaParaIA = { clave: string; descripcion: string };
    interface Clasificador { clasificar(mail: MailParaIA, carpetas: CarpetaParaIA[], idioma: Idioma): Promise<Clasificacion> } // idioma de quePide y plazo
    class ErrorDeConfiguracionIA extends Error {} // falta el modelo, o la API key es inválida o no tiene permiso
    class ClasificadorFalso implements Clasificador {
      constructor(responder: (mail: MailParaIA) => Clasificacion | Promise<Clasificacion>)
      llamadas: MailParaIA[]
    }
    ```
  - En `clasificador-claude.ts`:
    `class ClasificadorClaude implements Clasificador { constructor(opciones?: { modelo?: string; cliente?: Anthropic }) }`.
    - `modelo` tiene como valor por defecto `process.env.CLAUDE_MODELO_CLASIFICACION`; si falta,
      el constructor lanza `ErrorDeConfiguracionIA` con un mensaje que nombra la variable.
    - `cliente` tiene como valor por defecto `new Anthropic()`.
    - Registra con `console.info("[ia] caché:", usage.cache_read_input_tokens, …)` para poder
      verificar que el caché funciona.

- [ ] **Step 1: Tests que fallan.** Usan un cliente falso: un objeto con `messages.parse` que
  guarda el pedido y devuelve una respuesta armada, convertido con `as unknown as Anthropic`.
  - `"usa el modelo de la variable de entorno"`: con `vi.stubEnv("CLAUDE_MODELO_CLASIFICACION", "modelo-x")`, el pedido tiene `model: "modelo-x"`.
  - `"sin variable de entorno lanza ErrorDeConfiguracionIA"`.
  - `"pide effort low y no manda thinking ni temperature"`.
  - `"las instrucciones van en system con cache_control y el mail en el mensaje"`:
    - `system[0].cache_control` es `{ type: "ephemeral" }`.
    - `system[0].text` contiene las claves y descripciones de las carpetas.
    - El contenido del mensaje del usuario contiene el asunto y el cuerpo, y **no** está en
      `system`.
  - `"el system no cambia entre mails"`: dos llamadas con mails distintos y el mismo idioma dan
    un `system` idéntico (`toEqual`). Si no, el caché no funciona.
  - `"pide quePide y plazo en el idioma del usuario"`:
    - Con `"en"`, `system[0].text` contiene `"in English"`.
    - Con `"es"`, contiene `"en español"`.
  - `"devuelve la clasificación parseada"`: `parsed_output` con
    `{ carpeta: "administracion", confianza: "alta", quePide: "Pagar la factura", plazo: "15/12" }`
    devuelve ese objeto.
  - `"una clave inventada se trata como dudosa"`: si `parsed_output.carpeta` no está entre las
    carpetas recibidas, devuelve `{ carpeta: null, confianza: "baja", … }`.
  - `"refusal, max_tokens o parsed_output null → dudoso"`: en los tres casos devuelve
    `{ carpeta: null, confianza: "baja", quePide: "", plazo: null }`.
  - `"AuthenticationError y PermissionDeniedError se convierten en ErrorDeConfiguracionIA"`: el
    cliente falso lanza `new Anthropic.AuthenticationError(...)` (revisar la firma del
    constructor en los tipos del SDK). Cualquier otro error se relanza tal cual.
  - En `carpetas.test.ts`:
    - Hay 6 carpetas con claves únicas.
    - Solo `requiere_accion` tiene `quedaEnBandeja`.
    - `nombreDeEtiqueta("informativo", "es") === "Inboxa/Informativo"`.
    - `nombreDeEtiqueta("informativo", "en") === "Inboxa/FYI"`.
- [ ] **Step 2:** Correr
  `npx vitest run src/lib/ia/clasificador-claude.test.ts src/lib/procesamiento/carpetas.test.ts`.
  Esperado: FAIL.
- [ ] **Step 3:** Implementar.
  - El esquema de zod se arma por llamada:
    `z.object({ carpeta: z.enum(claves), confianza: z.enum(["alta","media","baja"]), quePide: z.string(), plazo: z.string().nullable() })`.
  - Pedido: `messages.parse({ model, max_tokens: 2000, system: [{ type: "text", text: instrucciones(carpetas), cache_control: { type: "ephemeral" } }], messages: [{ role: "user", content: mailComoTexto }], output_config: { effort: "low", format: zodOutputFormat(esquema) } })`.
  - `instrucciones(carpetas, idioma)` (en `instrucciones.ts`) explica:
    - Qué es Inboxa.
    - La regla de confianza: "alta solo si un humano no dudaría".
    - Que `requiere_accion` es para lo que pide hacer algo hoy o tiene un plazo cercano.
    - Que `quePide` es una línea, vacía si no pide nada.
    - En qué idioma escribir `quePide` y `plazo`: la frase sale de un mapa interno de
      `instrucciones.ts` (`{ en: "Write quePide and plazo in English.", es: "Escribí quePide y
      plazo en español." }`). No sale de los diccionarios de la interfaz, porque no es texto
      visible.
    - El resto del prompt va en español.
    - Que `plazo` va solo si el mail lo menciona.
    - Unos 4–6 ejemplos cortos.
    - Tiene que superar los 512 tokens: verificarlo con `client.messages.countTokens` una vez a
      mano y anotar el número en un comentario.
  - Si `zodOutputFormat` no acepta un enum dinámico, revisar los tipos de `@anthropic-ai/sdk/helpers/zod` antes de cambiar el enfoque.
- [ ] **Step 4:** Agregar a `eslint.config.mjs` una restricción
  `soloAnthropicEnIA = { group: ["@anthropic-ai/sdk", "@anthropic-ai/sdk/*"], message: "El SDK de Anthropic solo se importa en src/lib/ia/. Usá un Clasificador." }`.
  Aplicarla a `src/**` salvo `src/lib/ia/**`, en los bloques existentes, y agregar un bloque
  para `src/lib/ia/**` que prohíba Gmail y Better Auth. Agregar
  `CLAUDE_MODELO_CLASIFICACION=claude-opus-5-5` a `.env.example`, con un comentario.
- [ ] **Step 5:** Correr `npm test` y `npm run lint`. Esperado: verde.
- [ ] **Step 6:** Commit: `feat: clasificar mails con Claude y salida estructurada`.

### Task 5: Almacén de procesamiento

**Files:**
- Create: `src/lib/procesamiento/almacen.ts` (interfaz y `AlmacenEnMemoria`),
  `src/lib/procesamiento/almacen-prisma.ts`
- Test: `src/lib/procesamiento/almacen.test.ts`, `src/lib/procesamiento/almacen-prisma.int.test.ts`

**Interfaces:**
- Consumes: `CARPETAS_POR_DEFECTO` (Tarea 4) y los modelos de la Tarea 1.
- Produces:
  ```ts
  type CarpetaGuardada = { id: string; clave: ClaveCarpeta; descripcion: string; quedaEnBandeja: boolean; idEnProveedor: string | null };
  type RegistroProcesado = { mailId: string; hiloId: string; carpetaId: string | null; confianza: Confianza; quePide: string; plazo: string | null; movido: boolean; remitente: string; asunto: string; recibidoEn: Date };
  interface AlmacenProcesamiento {
    asegurarCarpetas(usuarioId: string): Promise<CarpetaGuardada[]>; // crea las que faltan; devuelve las activas, por orden
    guardarIdEnProveedor(carpetaId: string, idEnProveedor: string): Promise<void>;
    mailsYaProcesados(usuarioId: string, mailIds: string[]): Promise<Set<string>>;
    hilosConRequiereAccion(usuarioId: string, hiloIds: string[]): Promise<Set<string>>;
    guardarProcesado(usuarioId: string, registro: RegistroProcesado): Promise<void>; // si choca con @@unique, no hace nada
  }
  class AlmacenEnMemoria implements AlmacenProcesamiento { registros: RegistroProcesado[] }
  class AlmacenPrisma implements AlmacenProcesamiento { constructor(db?: PrismaClient) } // por defecto, obtenerDb()
  ```
  `descripcion` sale de `CARPETAS_POR_DEFECTO` según la `clave`: no se guarda en la base.

- [ ] **Step 1: Tests que fallan.** Es una misma batería, escrita como
  `function contratoDeAlmacen(crear: () => Promise<{ almacen; usuarioId }>)` y exportada desde
  `almacen.test.ts`, que se corre contra `AlmacenEnMemoria`:
  - `"asegurarCarpetas crea las 6 y es idempotente"`: llamarla dos veces da 6 carpetas con los
    mismos `id`.
  - `"mailsYaProcesados devuelve solo los guardados"`.
  - `"guardarProcesado dos veces el mismo mail no falla ni duplica"`.
  - `"hilosConRequiereAccion"`: solo los hilos con un registro en la carpeta cuya clave es
    `requiere_accion`.
  - `"guardarIdEnProveedor se ve en la próxima asegurarCarpetas"`.
- [ ] **Step 2:** En `almacen-prisma.int.test.ts`, correr la misma batería contra
  `AlmacenPrisma`, con un usuario de prueba creado en `beforeEach`
  (`email: \`test-${crypto.randomUUID()}@inboxa.test\``) y borrado en `afterEach`. El borrado
  en cascada limpia sus filas.
- [ ] **Step 3:** Correr `npx vitest run src/lib/procesamiento/almacen.test.ts`. Esperado: FAIL.
- [ ] **Step 4:** Implementar los dos almacenes. En Prisma:
  - `asegurarCarpetas` hace `upsert` por `usuarioId_clave`, con `update: {}`.
  - `guardarProcesado` captura el error `P2002` y lo ignora.
- [ ] **Step 5:** Correr `npm test` y `npm run test:integracion`. Esperado: verde.
- [ ] **Step 6:** Commit: `feat: guardar carpetas y mails procesados`.

### Task 6: Orquestador `procesarBandeja`

**Files:**
- Create: `src/lib/procesamiento/procesar-bandeja.ts`, `src/lib/procesamiento/en-paralelo.ts`
- Test: `src/lib/procesamiento/procesar-bandeja.test.ts`, `src/lib/procesamiento/en-paralelo.test.ts`

**Interfaces:**
- Consumes: `MailConnector` (Tarea 2), `prepararMail` (Tarea 3), `Clasificador` y
  `ErrorDeConfiguracionIA` (Tarea 4), `AlmacenProcesamiento` (Tarea 5), `nombreDeEtiqueta`.
- Produces:
  ```ts
  type DependenciasProcesamiento = { conector: MailConnector; clasificador: Clasificador; almacen: AlmacenProcesamiento; ahora?: () => Date };
  type ResultadoProcesamiento = { procesados: number; movidos: number; dudosos: number; fallidos: number; porCarpeta: Partial<Record<ClaveCarpeta, number>> }; // por clave: la interfaz la traduce
  function procesarBandeja(usuarioId: string, idioma: Idioma, deps: DependenciasProcesamiento): Promise<ResultadoProcesamiento>; // idioma del PERFIL
  function enParalelo<T, R>(items: T[], limite: number, fn: (item: T) => Promise<R>): Promise<PromiseSettledResult<R>[]>; // respeta el orden de items
  const VENTANA_HORAS = 72, TOPE_POR_CORRIDA = 200, EN_PARALELO = 5;
  ```
- **Algoritmo** (el del spec, con estos detalles):
  1. `asegurarCarpetas`. Para cada carpeta:
     `asegurarCarpeta({ id: idEnProveedor, nombre: nombreDeEtiqueta(clave, idioma) })`, y si
     el `id` devuelto difiere de `idEnProveedor`, `guardarIdEnProveedor`.
  2. `listarMailsDesde(ahora − 72 h, { limite: 200 })`.
  3. Quedarse con el más nuevo por `hiloId` y descartar los de `mailsYaProcesados`.
  4. `hilosConRequiereAccion` de esos hilos.
  5. Clasificar `pendientes[0]` solo y el resto con `enParalelo(…, 5, …)`.
  6. Para cada resultado, decidir la acción (ver la regla abajo), ejecutarla y
     `guardarProcesado`.
- **Regla de acción:**
  - Hay que mover si `carpeta !== null && confianza === "alta" && !carpeta.quedaEnBandeja && !hiloConRequiereAccion`.
  - Si no hay que mover y `carpeta !== null` → `marcarConversacionConCarpeta`.
  - Si `carpeta === null` → no se toca Gmail, pero se registra como dudoso.
  - `dudosos` cuenta los que tienen `confianza !== "alta"` o `carpeta === null`.
- **Errores:**
  - `ErrorDeConexionCorreo` y `ErrorDeConfiguracionIA` cortan la corrida: se relanzan.
  - Cualquier otro error de un mail suma a `fallidos`, se registra con
    `console.warn("[procesamiento] falló", mailId, error)` y el mail no se guarda.

- [ ] **Step 1: Tests de `enParalelo` que fallan**:
  - `"nunca corre más de 'limite' a la vez"`: un contador de tareas activas, con `limite = 2` y
    6 ítems, tiene un máximo de 2.
  - `"devuelve los resultados en orden, con los rechazos incluidos"`.
- [ ] **Step 2: Tests de `procesarBandeja` que fallan.** Usan `ConectorEnMemoria`,
  `ClasificadorFalso`, `AlmacenEnMemoria` y `ahora = () => new Date("2026-12-08T11:59:00Z")`.
  - `"crea las etiquetas Inboxa/… en el idioma del perfil"`:
    - Con `"es"`, el conector tiene las 6 carpetas `Inboxa/…` en español.
    - Con `"en"`, las tiene en inglés.
  - `"si cambia el idioma, renombra las etiquetas y los mails siguen etiquetados"`: corrida en
    `"es"` y después en `"en"` con el mismo conector:
    - Siguen siendo 6 carpetas, con los mismos `id`.
    - Ahora tienen nombres en inglés.
    - Un mail movido en la primera corrida conserva su carpeta.
  - `"el clasificador recibe el idioma del perfil"`.
  - `"mueve lo clasificado con confianza alta"`: una newsletter con confianza alta pasa a
    `carpetasDe` igual a `[idNewsletters]`.
  - `"requiere acción nunca sale de la bandeja, aunque la confianza sea alta"`.
  - `"confianza media queda en la bandeja con la etiqueta"` y suma a `dudosos`.
  - `"carpeta null no toca Gmail y se registra como dudoso"`.
  - `"un hilo con requiere_accion previo no sale de la bandeja"`: en el almacén ya hay un
    registro de `h1` en `requiere_accion`, y un mensaje nuevo de `h1` como newsletter alta
    queda en `INBOX`.
  - `"varios mensajes del mismo hilo: se clasifica solo el más nuevo"`: hay 2 mensajes de `h1`,
    y `clasificador.llamadas` tiene largo 1 con el asunto del más nuevo.
  - `"segunda corrida no vuelve a clasificar"`: al correr dos veces,
    `clasificador.llamadas.length` no cambia en la segunda.
  - `"ignora mails fuera de la ventana de 72 h"`: un mail de hace 73 h no se clasifica.
  - `"si falla un mail, los demás siguen y el fallido se reintenta"`: con 3 mails y el segundo
    lanzando `new Error("529")`, `fallidos === 1` y hay 2 registros. La segunda corrida (con el
    clasificador ya sano) clasifica solo ese mail.
  - `"ErrorDeConfiguracionIA corta la corrida"`: `rejects.toBeInstanceOf(ErrorDeConfiguracionIA)`.
  - `"etiqueta borrada a mano se recrea"`: después de la primera corrida, un conector nuevo y
    vacío (que simula etiquetas borradas) recibe la etiqueta otra vez y el almacén guarda el
    `idEnProveedor` nuevo.
  - `"el primer mail se clasifica antes que el resto"`: el `ClasificadorFalso` anota el momento
    de inicio y fin de cada llamada, y la primera termina antes de que empiece cualquier otra.
  - `"porCarpeta cuenta por clave"`: da `{ newsletters: 1, … }`.
- [ ] **Step 3:** Correr `npx vitest run src/lib/procesamiento/`. Esperado: FAIL.
- [ ] **Step 4:** Implementar `enParalelo` y `procesarBandeja` en funciones chicas:
  `asegurarEtiquetas`, `pendientesDeClasificar`, `decidirAccion` y `aplicarYGuardar`.
- [ ] **Step 5:** Correr `npm test`. Esperado: verde.
- [ ] **Step 6:** Commit: `feat: procesar la bandeja de entrada con IA`.

### Task 7: Botón "Procesar ahora", privacidad y documentación

**Files:**
- Create: `src/app/panel/acciones.ts` (`"use server"`), `src/app/panel/boton-procesar.tsx`
  (`"use client"`), `src/lib/procesamiento/crear.ts` (`server-only`), `docs/privacidad.md`
- Modify: `src/app/panel/page.tsx` (mostrar el botón cuando hay conector), `CLAUDE.md`,
  `src/lib/idioma/textos/en.ts` y `es.ts` (grupo `procesar`)
- Test: `src/app/panel/boton-procesar.test.tsx`, `src/lib/procesamiento/mensaje-resultado.test.ts`

**Interfaces:**
- Consumes: `procesarBandeja` y `ResultadoProcesamiento` (Tarea 6), `obtenerConectorDeCorreo`,
  `verificarSesion`, `obtenerTextos`, `textosDe`, `nombreDeCarpeta`.
- Produces:
  - En `crear.ts`:
    `procesarBandejaDe(usuarioId: string, idioma: Idioma): Promise<ResultadoProcesamiento | null>`.
    Arma las dependencias reales y devuelve `null` si no hay conector.
  - En `acciones.ts`, la acción:
    `procesarAhora(): Promise<EstadoProcesamiento>`, con
    `type EstadoProcesamiento = { estado: "ok"; mensaje: string } | { estado: "reconectar" } | { estado: "error"; mensaje: string }`.
    - Llama a `verificarSesion()`.
    - Procesa con `user.idioma`, el del **perfil**, porque las etiquetas siguen al perfil.
    - Arma los mensajes con `obtenerTextos()`, en el idioma de la interfaz.
    - Atrapa `ErrorDeConexionCorreo` → `reconectar`.
    - Atrapa `ErrorDeConfiguracionIA` → `error` con `textos.procesar.errorConfiguracion`. El
      mensaje interno va solo al log.
    - Cualquier otro error → `error` con `textos.procesar.errorGenerico`.
  - En `src/lib/procesamiento/mensaje-resultado.ts`:
    `mensajeDeResultado(r: ResultadoProcesamiento, idioma: Idioma): string`, una función pura.
    Usa `textosDe(idioma).procesar` y `nombreDeCarpeta(clave, idioma)`.
- **Grupo `procesar` en los diccionarios.** Las funciones resuelven el plural:
  - `boton`: "Process now" / "Procesar ahora".
  - `procesando`: "Processing…" / "Procesando…".
  - `sinNovedades`: "There were no new emails to sort." / "No había mails nuevos para ordenar."
  - `ordene(n)`: "Sorted 1 email" / "Sorted N emails"; "Ordené 1 mail" / "Ordené N mails".
  - `dudosos(n)`: "N uncertain (left in your inbox)" / "N dudosos (quedaron en tu bandeja)".
  - `fallidos(n)`: "N couldn't be processed; they'll be retried next run." /
    "N no se pudieron procesar; se reintentan en la próxima corrida."
  - `errorConfiguracion`: "The AI isn't configured. Check the server settings." /
    "La IA no está configurada. Revisá la configuración del servidor."
  - `errorGenerico`: "Couldn't process right now. Try again in a few minutes." /
    "No se pudo procesar. Probá de nuevo en unos minutos."
- **Formato de `mensajeDeResultado`:**
  - Sin mails procesados: `sinNovedades`.
  - Si no: `ordene(N) + ": "` más `"<cantidad> <nombre de carpeta>"` separados por coma, en el
    orden de `CARPETAS_POR_DEFECTO`.
  - Después, `", " + dudosos(D)` si `D > 0`, y `". " + fallidos(F)` si `F > 0`.

- [ ] **Step 1: Tests que fallan**:
  - `mensajeDeResultado`: los casos 0, 1 y N, con y sin dudosos, y con fallidos, en `"en"`. Al
    menos un caso en `"es"`:
    `"Ordené 3 mails: 2 Newsletters y promociones, 1 Administración"`.
  - `BotonProcesar` (Testing Library), recibiendo por props la acción y sus strings, sin el
    diccionario entero:
    - Muestra el texto de `boton`.
    - Mientras corre: el botón queda deshabilitado con el texto de `procesando`.
    - Con `ok`: muestra el mensaje.
    - Con `error`: muestra el texto con `role="alert"`.
    - Con `reconectar`: muestra el aviso de reconexión que ya existe
      (`ConectarGmail motivo="reconectar"`), al que la página le pasa `textos`.
- [ ] **Step 2:** Correr
  `npx vitest run src/app/panel/boton-procesar.test.tsx src/lib/procesamiento/mensaje-resultado.test.ts`.
  Esperado: FAIL.
- [ ] **Step 3:** Implementar.
  - El botón usa `useActionState` o `useTransition`, según lo que diga la guía de Next 16 en
    `node_modules/next/dist/docs/` para Server Actions.
  - `page.tsx` renderiza `<BotonProcesar accion={procesarAhora} />` arriba de `ListaMails` cuando
    hay conector.
  - Revisar en la misma guía si `maxDuration` (por ejemplo, 300) se puede declarar con
    `cacheComponents`. Si se puede, ponerlo en `page.tsx` con un comentario que explique el
    porqué.
- [ ] **Step 4:** Escribir `docs/privacidad.md`, para responder cuando un cliente pregunte:
  - Qué se manda a la IA y qué no: adjuntos, citas, firmas, el tope de 4000 caracteres.
  - Qué se guarda en la base: metadatos y "qué pide", nunca el cuerpo.
  - Que Inboxa nunca envía ni borra mails.
  - Dónde corre: Anthropic y Neon en São Paulo.
- [ ] **Step 5:** Actualizar `CLAUDE.md`:
  - En `MailConnector`: `listarMailsDesde`, `moverConversacionACarpeta`,
    `marcarConversacionConCarpeta` y `asegurarCarpeta` (crea, recrea o renombra).
  - Las etiquetas `Inboxa/…` van en el idioma del perfil y se renombran si cambia.
  - En Gmail: "carpeta = etiqueta; mover = `threads.modify` quitando `INBOX`".
  - Nueva sección "IA en `src/lib/ia/`": único lugar con `@anthropic-ai/sdk`, modelo por
    `CLAUDE_MODELO_CLASIFICACION`, tests con `ClasificadorFalso`.
  - `src/lib/procesamiento/` con `procesarBandeja`.
  - En los tests: `AlmacenEnMemoria`.
- [ ] **Step 6: Verificación completa:** correr `npm test`, `npm run lint`,
  `npm run test:integracion` y `npm run build`. Esperado: todo en verde.
- [ ] **Step 7:** Commit: `feat: botón para procesar la bandeja desde el panel`, y después
  `docs: documentar privacidad y módulos de IA`.

### Task 8: Prueba manual de punta a punta (con el usuario)

- [ ] **Step 1:** El usuario carga `ANTHROPIC_API_KEY` y
  `CLAUDE_MODELO_CLASIFICACION=claude-opus-5-5` en `.env` y reinicia `npm run dev`.
- [ ] **Step 2:** En `/panel`, apretar "Procesar ahora". Esperado:
  - El mensaje con las cantidades.
  - En Gmail aparecen las etiquetas `Inboxa/…`.
  - Las newsletters y notificaciones con confianza alta salen de la bandeja de entrada.
  - Lo que requiere acción sigue en la bandeja, con su etiqueta.
- [ ] **Step 3:** En la terminal, las líneas `[ia] caché:` muestran `cache_read_input_tokens > 0`
  desde el segundo mail. Si dan 0, las instrucciones no llegan a los 512 tokens.
- [ ] **Step 4:** Apretar de nuevo. Esperado: el mensaje de "no había mails nuevos", en el
  idioma de la interfaz.
- [ ] **Step 4b:** Cambiar el idioma con el selector y procesar de nuevo. Esperado: en Gmail,
  las etiquetas `Inboxa/…` cambian de nombre y los mails siguen en ellas.
- [ ] **Step 5:** En `db:studio`, `mails_procesados` tiene filas sin ningún cuerpo de mail.
- [ ] **Step 6:** Push y PR hacia `main`.
