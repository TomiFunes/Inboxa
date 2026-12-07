# Diseño — Fase 3: clasificación con IA y resumen de la mañana

Fecha: 2026-12-07 · Estado: revisado, pendiente de aprobación

## Intención

Inboxa existe para que cada persona empiece el día sabiendo **qué tiene que hacer hoy** sin leer
toda la bandeja de entrada. La Fase 2 dejó el acceso a Gmail (`MailConnector`). La Fase 3 agrega:

1. **Ordenar:** la IA clasifica cada mail nuevo en una carpeta y Inboxa lo mueve, solo cuando la
   IA está segura.
2. **Resumir:** un mail de resumen que aparece arriba en la bandeja de entrada, legible en menos
   de un minuto, y el mismo contenido guardado en el panel con historial.

Lo dispara un botón **"Procesar ahora"** en el panel. El proceso programado (08:59) es la Fase 4 y
va a llamar exactamente a la misma función.

## Objetivos

- Clasificar cada mail nuevo de la bandeja de entrada en una de las carpetas del usuario.
- Mover solo lo clasificado con confianza alta; lo dudoso queda en la bandeja de entrada con la
  etiqueta puesta.
- Generar el resumen con este formato: requiere acción hoy, por responder, lo que se ordenó solo y
  dudosos.
- Poder comparar modelos (Opus contra Haiku) con datos reales antes de la Fase 4.

## No objetivos (por ahora)

- Proceso programado y worker (Fase 4).
- UI para renombrar o desactivar carpetas (Fase 5). El modelo de datos ya lo permite.
- Que la IA proponga carpetas nuevas.
- Corregir una clasificación desde el panel. Se registran los datos para poder hacerlo después.
- Outlook (Fase 6).

## Anti-objetivos (lo que no tiene que pasar nunca)

- **Sacar de la bandeja de entrada un mail que requiere acción.** Es el peor error posible: el
  usuario se pierde algo importante. Ante la duda, el mail se queda.
- **Mandar a la IA más de lo necesario:** no van adjuntos, respuestas citadas ni firmas.
- **Enviar mails:** el resumen se *inserta* en la bandeja del propio usuario, nunca se envía.
- **Que el núcleo importe el SDK de Anthropic o algo de Gmail.**

## Restricciones

- Reglas del `CLAUDE.md`: los proveedores van detrás de interfaces, los secretos solo en
  variables de entorno, `verificarSesion()` antes de tocar datos, TDD, y ESLint verifica la
  arquitectura.
- SDK oficial `@anthropic-ai/sdk` (no `fetch` a mano) y `zod` para el esquema de la respuesta.
- **Privacidad:** a la IA le llegan solo remitente, asunto y cuerpo recortado (sin respuestas
  citadas ni firmas, con un tope de largo). Se documenta en `docs/privacidad.md`, para responder
  cuando un cliente pregunte.

## Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| **A. Una llamada por mail con respuesta estructurada** ✅ | Los fallos quedan aislados; el resultado se guarda apenas llega (idempotente); simple de testear | Las instrucciones se repiten en cada llamada; lo mitiga el caché de prompts |
| B. Todos los mails en una llamada | Las instrucciones van una sola vez | Si falla, se pierden todos; la IA puede saltear o mezclar mails; reintentos complicados |
| C. Batches API (diferido, 50 % más barato) | Cuesta la mitad | Sin tiempo de respuesta garantizado; no sirve para "Procesar ahora" |

**Elegido: A.** C queda como optimización posible para la Fase 4: cambia solo la forma de enviar,
no el esquema ni la plantilla.

**El resumen lo arma el código, no la IA.** Cada línea sale de los datos que la IA devolvió para un
mail concreto. Así no inventa, se testea sin gastar en la API y no necesita una segunda llamada.

## Decisiones tomadas

### Carpetas (tabla `Carpeta`, una fila por usuario)

Se crean la primera vez que se procesa la bandeja (función idempotente `asegurarCarpetas`), no en
el login: así no se toca la configuración de Better Auth.

Los nombres visibles de abajo son los de español. El nombre depende del idioma del perfil
(`Usuario.idioma`) y sale de los diccionarios; ver `2026-12-07-idiomas-design.md`, sección
"Impacto en la Fase 3".

| Clave estable | Nombre visible | Etiqueta en Gmail | ¿Sale de la bandeja de entrada? |
|---|---|---|---|
| `requiere_accion` | Requiere acción | `Inboxa/Requiere acción` | **No, nunca** |
| `por_responder` | Por responder | `Inboxa/Por responder` | Sí, si la confianza es alta |
| `informativo` | Informativo | `Inboxa/Informativo` | Sí, si la confianza es alta |
| `administracion` | Administración | `Inboxa/Administración` | Sí, si la confianza es alta |
| `notificaciones` | Notificaciones | `Inboxa/Notificaciones` | Sí, si la confianza es alta |
| `newsletters` | Newsletters y promociones | `Inboxa/Newsletters y promociones` | Sí, si la confianza es alta |

- Campos: `usuarioId`, `clave`, `activa` (para la Fase 5), `quedaEnBandeja`, `orden` e
  `idEnProveedor` (el ID de la etiqueta en Gmail; nullable hasta crearla). `@@unique([usuarioId, clave])`.
  **Sin `nombre`**: se calcula con la clave y el idioma del perfil.
- *Decisión mía:* el ID de la etiqueta se guarda en `idEnProveedor` en vez de buscarse por nombre en cada
  corrida. Así, cuando en la Fase 5 se renombre una carpeta, se renombra la etiqueta en lugar de crear
  otra. El nombre del campo es genérico, no dice "Gmail", para no romper la regla de que el núcleo no
  sabe del proveedor. En cada
  corrida llama a `asegurarCarpeta({ id: idEnProveedor, nombre })` y actualiza `idEnProveedor`;
  así se recrea una etiqueta borrada a mano y se renombra si cambió el idioma.
- La IA recibe y devuelve la **clave**, no el nombre. Así, si en la Fase 5 el usuario renombra una
  carpeta, la clasificación no se rompe.
- El prefijo `Inboxa/` agrupa todo bajo una etiqueta padre en Gmail y evita chocar con etiquetas
  que el usuario ya tenga.

### Se trabaja por conversación (decidido por el usuario)

Gmail muestra conversaciones: si solo se saca de la bandeja el último mensaje, la conversación
sigue apareciendo. Por eso:

- Se clasifica el **mensaje más nuevo de cada conversación** (`hiloId`), y la etiqueta o el
  movimiento se aplica a la **conversación entera**.
- La IA ve solo ese mensaje, sin los anteriores (por privacidad y costo). Las respuestas citadas
  se siguen quitando.
- Si llega una respuesta nueva a una conversación ya movida, Gmail la devuelve a la bandeja de
  entrada. Como es un mensaje nuevo (otro `mailId`), se clasifica de nuevo.
- **Protección de "Requiere acción":** si algún mensaje anterior de la conversación quedó
  registrado en `MailProcesado` como `requiere_accion`, la conversación **no** sale de la bandeja,
  aunque el mensaje nuevo se clasifique con confianza alta en otra carpeta. Solo se le pone la
  etiqueta.

### Contrato `MailConnector`: cambios

- **3a:** las operaciones pasan a trabajar sobre la conversación:
  - `moverACarpeta(mailId, …)` se reemplaza por `moverConversacionACarpeta(hiloId, carpetaId)`.
    En Gmail es `threads/{id}/modify`: agrega la etiqueta y quita `INBOX`.
  - Se agrega `marcarConversacionConCarpeta(hiloId, carpetaId)`, que pone la etiqueta **sin**
    sacarla de la bandeja de entrada. Se usa para "Requiere acción" y para los dudosos. En Outlook
    va a ser una *categoría*.
  - `moverACarpeta` hoy solo se usa en tests, así que se quita para mantener el contrato chico.
- **3b:** `insertarEnBandeja(mensaje)` deja un mensaje en la bandeja de entrada del usuario sin
  enviarlo. En Gmail usa `messages.insert`, que el permiso `gmail.modify` ya cubre.
- Se actualizan `ConectorEnMemoria`, `GmailConnector` y el `CLAUDE.md`.

### Clasificador (`src/lib/ia/`)

- Interfaz `Clasificador { clasificar(mail: MailParaIA, carpetas): Promise<Clasificacion> }` con
  dos implementaciones: `ClasificadorClaude` (SDK) y `ClasificadorFalso` (tests).
- `src/lib/ia/` es el **único** lugar que importa `@anthropic-ai/sdk`. Se agrega la regla
  `no-restricted-imports` en ESLint.
- **Modelo:** variable de entorno `CLAUDE_MODELO_CLASIFICACION`. Es obligatoria: si falta, el
  proceso falla con un mensaje claro. En `.env.example` va `claude-opus-5-5`. No queda escrito en
  el código.
- **Credencial:** `ANTHROPIC_API_KEY` (ya está en `.env.example`), leída por el cliente del SDK.
- **Esfuerzo:** `output_config.effort: "low"`. Clasificar no necesita razonamiento profundo, y con
  menos esfuerzo se gastan menos tokens y se espera menos.
- **Respuesta estructurada:** `client.messages.parse` con `zodOutputFormat`. El esquema es:
  - `carpeta`: una de las claves activas (enum armado a partir de las carpetas del usuario).
  - `confianza`: `"alta" | "media" | "baja"`.
  - `quePide`: una línea en español con lo que pide el mail. Vacía si no pide nada.
  - `plazo`: el plazo **solo si el mail lo menciona**, como texto (p. ej. "viernes 12/12"); si no
    menciona ninguno, `null`.
- **Caché de prompts:** las instrucciones fijas (carpetas, criterios de cada una, reglas de
  confianza y ejemplos) van en el `system`, con `cache_control`. El mail va después. El prompt
  fijo tiene que superar los **512 tokens** (el mínimo cacheable en los modelos 5.5); si no llega,
  el caché no se aplica y la API no avisa. Para comprobarlo, el proceso registra en el log
  `usage.cache_read_input_tokens`. El primer mail de cada corrida se manda solo (eso escribe el
  caché) y el resto en paralelo, de a 5.
- **Rechazos y cortes:** si `stop_reason` es `refusal` o `max_tokens`, o `parsed_output` viene
  vacío, el mail se trata como **dudoso** (queda en la bandeja de entrada con la etiqueta de la
  carpeta más probable, o sin etiqueta si no hay ninguna). No se usa el `fallbacks` del servidor:
  el modelo se elige por variable de entorno y Haiku 5.5 no lo soporta. Además, dejar el mail en
  la bandeja ya es un resultado seguro.

### Preparación del mail (función pura, `src/lib/ia/preparar-mail.ts`)

- Quita las respuestas citadas: líneas que empiezan con `>` y todo lo que sigue a marcadores como
  `El … escribió:`, `On … wrote:`, `-----Original Message-----` y `De: … Enviado:`.
- Quita la firma: todo lo que sigue al delimitador estándar `-- `.
- Recorta a un tope de caracteres (decisión mía: **4000**) y lo marca con `[…recortado]`.
- El resultado (`MailParaIA`) tiene solo `de`, `asunto`, `fecha` y `cuerpo`.

### Orquestador `procesarBandeja(usuarioId, dependencias)` (`src/lib/procesamiento/`)

1. `asegurarCarpetas` en la base y `asegurarCarpeta` en el proveedor, para cada carpeta activa.
2. Lista los mails de la bandeja de entrada de las **últimas 72 h**, con un tope de **200 por
   corrida**. *Decisión mía:* es una ventana fija, sin "cursor" de última corrida. Si una corrida
   falla a la mitad o llega al tope, lo que quedó sin procesar sigue en la bandeja de entrada y la
   siguiente corrida lo vuelve a tomar; con un cursor, esos mails podrían quedar afuera para
   siempre. 72 h cubre un fin de semana.
3. Descarta:
   - Los que ya están en `MailProcesado` (`@@unique([usuarioId, mailId])`).
   - Los resúmenes de Inboxa: los mails con la etiqueta `Inboxa/Resúmenes`.
   - Los mensajes que no son el más nuevo de su conversación.
4. Clasifica: el primero solo y el resto de a 5 en paralelo.
5. Para cada resultado:
   - Si la carpeta es `quedaEnBandeja` (Requiere acción), o la conversación ya tenía un mensaje
     `requiere_accion` → `marcarConversacionConCarpeta`.
   - Si la confianza es `alta` → `moverConversacionACarpeta`.
   - Si no → `marcarConversacionConCarpeta` (dudoso).
   - Lo guarda en `MailProcesado`: `mailId`, `hiloId`, carpeta, confianza, `quePide`, `plazo`,
     `movido`, remitente, asunto, fecha de recepción y fecha de proceso. **No se guarda el
     cuerpo.**
6. Devuelve un resultado con cantidades por carpeta, cantidad de dudosos y mails que fallaron.

- **Dependencias inyectadas** (conector, clasificador, reloj y base), como en la Fase 2: se testea
  con `ConectorEnMemoria` y `ClasificadorFalso`, sin Gmail ni Claude reales.
- **Errores:**
  - Un mail que falla en la IA después de los reintentos del SDK (rate limit, 5xx) no se registra,
    así que la próxima corrida lo vuelve a intentar.
  - Un error de autenticación con Anthropic corta la corrida con un mensaje claro.
  - `ErrorDeConexionCorreo` se maneja igual que hoy: el panel ofrece reconectar.
- **Doble clic / dos corridas a la vez:** el botón se deshabilita mientras procesa, y la
  restricción única en `MailProcesado` evita los duplicados. Una corrida simultánea podría
  clasificar dos veces el mismo mail; se acepta por ahora (en la Fase 4 lo resuelve el
  scheduler).

### Botón "Procesar ahora" (3a)

- Server Action en `src/app/panel/`: llama a `verificarSesion()` y después a `procesarBandeja`.
  Muestra el resultado ("Ordené 23 mails: 5 requieren acción, 3 dudosos…").
- Hay que revisar el límite de duración de la función en Vercel. Con ~3 s por mail y 5 en
  paralelo, 200 mails son unos 2 minutos. Si hace falta, se configura `maxDuration`.

### Resumen (3b)

- **Un resumen por corrida con novedades** (decidido por el usuario):
  - Cada corrida que procesó al menos un mail nuevo deja su propio resumen, con **solo los mails
    de esa corrida**.
  - Una corrida sin mails nuevos no inserta nada.
  - En la Fase 4 hay una sola corrida por día, así que va a ser un resumen por día.
- Tabla `Resumen`: `usuarioId`, `fecha` (día local del usuario), `contenido` (JSON con las
  secciones), `mailInsertadoId`, `creadoEn`. No hay restricción única por día.
  `MailProcesado.resumenId` vincula qué mails entraron en cada resumen.
- `armarResumen(datos)` es una función pura que devuelve `{ asunto, texto, html }`:
  - **Requiere acción hoy:** `Remitente — qué pide (plazo) [abrir]`, una línea por mail.
  - **Por responder (sin apuro):** el mismo formato, más corto.
  - **Lo que se ordenó solo:** solo cantidades ("14 en Notificaciones, 9 newsletters, 3 en
    Administración").
  - **Dudosos:** los que quedaron en la bandeja de entrada porque la IA no estaba segura.
  - **Sin nada urgente:** una sola línea que lo dice.
- **Entrega:**
  - `insertarEnBandeja`, con las etiquetas `INBOX`, `UNREAD` e `Inboxa/Resúmenes`.
  - HTML simple con versión en texto plano.
  - Remitente "Inboxa" con la dirección del propio usuario: nunca la de otra persona.
- **Enlaces "abrir":** los arma el conector, porque es lo único que sabe de Gmail. Se agrega
  `enlace` a `Mail`; en Gmail es `https://mail.google.com/mail/?authuser=<email>#all/<id>`.
- El panel muestra el último resumen y el historial de días anteriores, leídos de la tabla
  `Resumen`.

### Set de evaluación (3b, antes de la Fase 4)

- `npm run eval:exportar`: baja los últimos N mails de tu Gmail, ya pasados por
  `preparar-mail`, a `evals/clasificacion/mails.local.json`. Ese archivo va en el
  **`.gitignore`**, porque tiene mails reales y nunca se sube al repositorio.
- Etiquetás a mano 30–50 mails con `carpetaEsperada`.
- `npm run eval:clasificacion -- --modelo <id>` corre el clasificador real y reporta:
  - **Movidos por error:** mails que eran `requiere_accion` y la IA mandó a otra carpeta con
    confianza alta. Es la métrica que importa y el objetivo es 0.
  - Aciertos de carpeta, en total y por carpeta.
  - Proporción de dudosos, tokens usados y costo estimado.
- Gasta plata real (centavos por corrida); se corre a mano, nunca en CI.

## Qué queda a criterio de quien lo construya

- El texto exacto del prompt de sistema y los ejemplos (que superen los 512 tokens).
- `max_tokens` de la clasificación: tiene que dejar lugar al razonamiento interno. Sugerencia:
  alrededor de 2000.
- Los nombres internos de archivos y funciones auxiliares.
- El estilo visual del HTML del resumen, siempre simple y legible en el celular.

## Partes y orden

- **PR 3a — Clasificar y ordenar:**
  - Tablas `Carpeta` y `MailProcesado`.
  - Conector por conversación: `moverConversacionACarpeta` y `marcarConversacionConCarpeta`.
  - `preparar-mail`, el clasificador y `procesarBandeja`.
  - Botón "Procesar ahora".
  - `docs/privacidad.md` y regla de ESLint.
- **PR 3b — Resumen y evaluación:**
  - Tabla `Resumen`, `insertarEnBandeja`, enlaces y `armarResumen`.
  - Historial en el panel.
  - Scripts de evaluación.

## Pasos manuales del usuario

- Crear una API key en la Consola de Claude y guardarla en `.env` como `ANTHROPIC_API_KEY`. Agregar
  también `CLAUDE_MODELO_CLASIFICACION=claude-opus-5-5`.
- En Vercel: cargar las mismas dos variables de entorno.
