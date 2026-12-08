# Diseño — Fase 3b: resumen de la mañana e historial

Completa la sección "Resumen (3b)" de `2026-12-07-clasificacion-y-resumen-design.md`, con los
ajustes de idioma de `2026-12-07-idiomas-design.md`. Lo que ya está decidido allá no se repite acá.

## Intención

Después de ordenar la bandeja, el usuario necesita saber **qué tiene que hacer hoy** sin abrir
cada mail. El resumen se lo dice en un solo mail, dentro de su propia bandeja, en su idioma, y le
cuenta qué se ordenó solo para que confíe en lo que hizo la IA.

## Alcance (decidido por el usuario)

- **PR 3b:** resumen (tabla, armado, inserción en Gmail) e historial en el panel.
- **PR 3c, aparte:** scripts de evaluación Opus contra Haiku. Son independientes y necesitan
  que el usuario etiquete mails a mano.

## Enfoques considerados

- **A. Resumir al final de `procesarBandeja`:** una sola llamada, pero el orquestador pasa a
  tener dos responsabilidades y un fallo del resumen se confunde con un fallo de la corrida.
- **B. Función aparte, `entregarResumen`, que corre después (elegido por el usuario):** cada
  parte se testea sola y, si falla el resumen, la bandeja ya quedó ordenada.
- **C. Armar el resumen leyendo de la base los mails sin resumen:** recupera resúmenes fallidos,
  pero mezcla corridas y contradice la decisión de "solo los mails de esa corrida".

## Decisiones

### Flujo
- `procesarBandeja` además devuelve `mails: MailDeLaCorrida[]`, uno por cada mail registrado en
  la corrida: `id` del registro, remitente, asunto, carpeta, confianza, quePide, plazo y `enlace`.
- `entregarResumen(usuarioId, idioma, mails, deps)` (en `src/lib/resumen/`):
  1. Si `mails` está vacío, no hace nada y devuelve `null`.
  2. Arma el contenido con `armarResumen` (función pura).
  3. Asegura la etiqueta `Inboxa/Resúmenes` (o `Inboxa/Summaries`).
  4. Inserta el mail con `conector.insertarEnBandeja`.
  5. Guarda la fila `Resumen` y le asigna `resumenId` a los `MailProcesado` de la corrida.
- `procesarYResumir(usuarioId, idioma)` llama a las dos. La usan el botón y, en la Fase 4, el
  worker. Si el resumen falla, el mensaje dice que se ordenó la bandeja pero no se pudo dejar el
  resumen. Los mails quedan sin `resumenId`, y no se reintenta (es un costo aceptado).

### Secciones (*decisión mía*, siguiendo el anti-objetivo de no perder nada importante)
- **Requiere acción hoy:** todos los clasificados como `requiere_accion`, **con cualquier
  confianza**. Esos mails ya se quedan en la bandeja; mostrarlos todos es lo más seguro.
- **Por responder:** los `por_responder`, también con cualquier confianza.
- **Lo que se ordenó solo:** cantidades por carpeta, contando los de confianza alta del resto de
  las carpetas.
- **Dudosos:** los de las otras carpetas sin confianza alta, y los que quedaron sin carpeta.
- Si las dos primeras secciones están vacías, se muestra la línea "Nada urgente hoy" en su lugar.
- Asunto: `Inboxa — 3 para hacer hoy · 8 dic` o `Inboxa — nada urgente · 8 dic`. La fecha es el
  día local según `Usuario.zonaHoraria`, con `localeDeFechas(idioma)`.

### Conector
- `Mail.enlace: string`. En Gmail es `https://mail.google.com/mail/?authuser=<email>#all/<hiloId>`.
  El email sale de `GET users/me/profile`, que se pide una sola vez por instancia del conector.
- `insertarEnBandeja({ asunto, texto, html, carpetaId }): Promise<string>` devuelve el id del
  mail insertado.
  - En Gmail usa `POST messages/insert` con `labelIds: ["INBOX", "UNREAD", carpetaId]`.
  - El mail es un MIME `multipart/alternative` con la parte de texto y la HTML en UTF-8.
  - El asunto va codificado (RFC 2047) para que los acentos se vean bien.
  - `From` y `To` son `Inboxa <email del usuario>`. Nunca se envía nada.
- `ConectorEnMemoria` guarda los mails insertados para que los tests puedan verlos.

### Etiqueta de resúmenes (*decisión mía*)
- No es una `Carpeta`, porque la IA no clasifica en ella. Cada `Resumen` guarda el `etiquetaId`
  que usó. La corrida siguiente le pasa el último a `asegurarCarpeta`, así que, si el idioma
  cambió, se renombra la misma etiqueta.

### Datos
- Tabla `Resumen` con los campos `id`, `usuarioId`, `fecha` (día local, `YYYY-MM-DD`),
  `contenido` (JSON con las secciones, incluidos los enlaces), `mailInsertadoId`, `etiquetaId`
  y `creadoEn`. Hay un índice por `(usuarioId, creadoEn)`.
- `MailProcesado.resumenId?` (`SetNull`).
- El contenido guarda remitente, quePide y plazo, igual que `MailProcesado`. **Nunca el cuerpo.**
  Se actualiza `docs/privacidad.md`.

### Seguridad del HTML
- Remitente, asunto, quePide y plazo vienen de mails de terceros, o de la IA leyendo esos mails.
  **En el HTML se escapan siempre** (`<`, `>`, `&`, `"`, `'`), para que un mail malicioso no
  pueda inyectar enlaces ni HTML en el resumen.
- Los enlaces "abrir" los arma el conector, nunca salen del texto del mail.

### Panel
- Debajo del botón aparece **el último resumen completo**, con las mismas secciones que el mail.
- Debajo, el **historial de resúmenes anteriores**: una línea por resumen (fecha y cantidades),
  que se despliega con `<details>` sin JavaScript. Se muestran los últimos 14.
- El panel lee de la tabla `Resumen` y los textos salen de los diccionarios. El contenido se
  muestra con los textos del idioma de la **interfaz**, porque guardamos datos y no frases.

## Queda a criterio de quien lo construya
- El estilo del HTML: simple, con estilos en línea (Gmail ignora `<style>` en algunos clientes) y
  legible en el celular.
- Los nombres internos de las funciones auxiliares.
