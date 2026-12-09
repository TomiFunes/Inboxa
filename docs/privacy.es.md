# Privacidad: qué hace Inboxa con tu correo

*[Read in English](privacy.md)*

Este documento responde las preguntas típicas de un cliente antes de conectar el
correo de su equipo. Describe lo que hace el código hoy (Fase 3: clasificar,
ordenar y dejar un resumen).

## Qué permisos pide

- El login con Google pide solo `openid email profile`.
- El acceso al correo se pide aparte, con el permiso `gmail.modify`: leer, etiquetar
  y mover, y dejar el resumen en tu propia bandeja. **Inboxa nunca envía ni borra mails.**
- Los tokens de acceso se guardan cifrados en la base.

## Qué se manda a la IA

Para clasificar cada conversación se manda a la API de Claude (Anthropic) **solo**
lo mínimo del mensaje más nuevo:

- Remitente, asunto y fecha.
- El texto del cuerpo, **limpio**: sin las respuestas anteriores citadas
  ("El lunes, Ana escribió:…", líneas con `>`) y sin la firma.
- Con un tope de **4000 caracteres**; si es más largo, se recorta.

**No** se mandan adjuntos, imágenes, el resto de los destinatarios ni los mensajes
anteriores de la conversación. El código que arma lo que se manda está en
`src/lib/ai/prepare-mail.ts`.

## Qué se guarda en la base

Por cada mail clasificado (tabla `mails_procesados`):

- IDs del mensaje y de la conversación en Gmail.
- Remitente, asunto y fecha de recepción.
- La carpeta, la confianza, si se movió, y lo que la IA resumió que pide el mail
  ("Aprobar el presupuesto") con su plazo, si lo menciona.

Por cada resumen (tabla `resumenes`): el día, el id del mail del resumen en Gmail,
la etiqueta usada y sus secciones con, por cada mail, el nombre del remitente, el
asunto, lo que pide, el plazo y el enlace para abrirlo en Gmail.

Los **remitentes personales** (tabla `remitentes_personales`): solo las direcciones
que el usuario agregó a mano en el panel, en minúsculas. No se guarda nada de los mails.

**Nunca se guarda el cuerpo del mail.** Si un cliente deja Inboxa, borrar su usuario
borra en cascada sus carpetas, sus resúmenes, sus remitentes personales y estos registros.

## Qué cambia en Gmail

- Crea etiquetas bajo `Inboxa/` (por ejemplo `Inboxa/Administración`), en el idioma del perfil.
- Solo saca de la bandeja de entrada lo que clasificó con **confianza alta**. Lo dudoso
  queda en la bandeja, con la etiqueta como sugerencia.
- Lo que "requiere acción" o "personal" nunca sale de la bandeja de entrada, y tampoco
  una conversación que alguna vez pasó por esas carpetas.
- Los mails de los remitentes personales van a "personal" aunque la IA dude, salvo que
  pidan algo para hoy (entonces van a "requiere acción").
- Después de cada corrida con mails nuevos, deja un mail de resumen en la bandeja del
  propio usuario, con la etiqueta `Inboxa/Resúmenes` (o `Inboxa/Summaries`). Se
  **inserta** en su buzón con `messages.insert`: no se envía, no pasa por ningún
  servidor de salida y nadie más lo recibe.
- En el resumen, todo lo que viene de los mails se escapa antes de armar el HTML: un
  remitente malicioso no puede meter enlaces ni código en él.

## Dónde corre

- Aplicación (Vercel) y base de datos (Neon, PostgreSQL): región São Paulo, Brasil.
- Clasificación: API de Claude, de Anthropic, que procesa los datos en su propia
  infraestructura. Antes de un contrato con un cliente, revisar las condiciones
  vigentes de Anthropic sobre uso y retención de datos de la API.
