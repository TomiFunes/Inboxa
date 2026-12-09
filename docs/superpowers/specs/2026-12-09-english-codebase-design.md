# Diseño: código en inglés (PR solo de renombres)

## Intención

Todo el código de Inboxa pasa a inglés: archivos, carpetas, identificadores, comentarios,
títulos de tests, logs, errores internos, docs y commits de acá en adelante. El repo es
portfolio para recruiters y el inglés es el idioma de trabajo esperado.

El autor pidió explícitamente **"no rompas nada"**. El PR no agrega funcionalidades: lo que
la app hace, lo que le manda a Claude, el mail de resumen y lo que ve el usuario quedan
idénticos.

## Objetivos

- Identificadores, archivos y carpetas en inglés (glosario abajo).
- Comentarios, títulos de tests, logs, errores internos y salida de consola de los scripts
  en inglés.
- `CLAUDE.md`, `docs/privacy.md` y los READMEs con los nombres nuevos.
  `CLAUDE.md` pasa a inglés, pero mantiene la regla de responderle al autor en español.
- Los valores de contrato pasan a inglés, con su migración: claves de carpeta, confianza,
  estados, variable de entorno, cookie, flags de los scripts y archivo local de evaluación.

## No objetivos

- **No se traduce el prompt del clasificador.** Cambiarlo cambia cómo clasifica la IA, y eso
  necesita una evaluación con plata. Queda para un PR aparte. El pedido a Claude tiene que
  quedar idéntico byte a byte.
- No se renombran tablas ni columnas de la base. Los nombres en español quedan fijados con
  `@map`/`@@map`.
- No se tocan las migraciones ya aplicadas, ni su contenido ni sus nombres: Prisma guarda un
  checksum de cada una.
- No se tocan los specs y planes viejos de `docs/superpowers/`.
- Las rutas (`/panel`, `/login`) no cambian.

## Anti-objetivos (sería un fracaso aunque compile)

- Que la IA reciba un pedido distinto. Eso invalidaría las evaluaciones hechas, y el caché.
- Que se pierdan o dupliquen carpetas, etiquetas de Gmail, resúmenes o remitentes personales.
- Que el panel deje de mostrar los resúmenes ya guardados.
- Que se pierda el archivo de evaluación etiquetado a mano.
- Que se pierda un test en el camino: cada archivo tiene que terminar con la misma cantidad
  de tests.

## Enfoques considerados

**Cómo renombrar identificadores**
1. *A mano, archivo por archivo.* Descartado: son ~650 nombres en 132 archivos. Es fácil
   olvidarse uno o traducir el mismo nombre de dos formas.
2. *Rename por símbolo con el language service de TypeScript (el F2 de VS Code).*
   Descartado: no ve las claves de los objetos que devuelven las fábricas de `vi.mock`, ni
   las claves sueltas que no están ligadas a un símbolo. Esas quedarían viejas y los tests
   usarían el módulo real.
3. *Codemod por texto de identificador, con una tabla revisada* (elegido). Recorre el AST de
   TypeScript y renombra **solo** los nodos `Identifier` cuyo texto está en la tabla; no
   toca strings ni comentarios. Lo acompañan cuatro controles:
   - un control de choques por archivo: aborta si un nombre nuevo ya existe en ese archivo;
   - un diff de tokens que prueba que solo cambiaron identificadores;
   - el chequeo de tipos;
   - los goldens.

**Datos guardados con valores en español** (`carpetas.clave`, `mails_procesados.confianza`,
el JSON de `resumenes.contenido` y el archivo de evaluación)
1. *Dejar los valores en español para siempre y traducir en la frontera.* No toca datos, pero
   deja una capa de traducción permanente en cada almacén.
2. *Migrar los valores* (elegido):
   - un `UPDATE` reversible para las dos columnas;
   - un lector legado para el JSON de los resúmenes viejos;
   - una conversión única del archivo de evaluación, que deja intacto el original.
3. *Reescribir también el JSON con SQL.* Descartado: es SQL de `jsonb` anidado, difícil de
   testear sin tocar los datos reales.

**El pedido a Claude**: se agrega un vocabulario de frontera en `src/lib/ai/wire.ts`. Adentro
de la app las claves son inglesas (`action_required`, `high`). El pedido sigue usando las
españolas (`requiere_accion`, `alta`) y las claves del esquema (`carpeta`, `confianza`,
`quePide`, `plazo`). Cuando se traduzca el prompt, este archivo pasa a ser la identidad.

## Decisiones

### Lo que queda en español a propósito

- Los valores de `es.ts`: es el diccionario en español.
- El prompt (`src/lib/ai/instructions.ts`) y las descripciones de las carpetas
  (`DEFAULT_FOLDERS[].description`), porque son texto del prompt.
- El vocabulario de frontera con Claude (`src/lib/ai/wire.ts`).
- Las claves y valores viejos que lee el lector legado de resúmenes.
- Las tablas y columnas de la base (`@map`).
- Las migraciones ya aplicadas.
- Los datos de ejemplo de los tests que hacen de mail real (nombres, asuntos, cuerpos), y los
  marcadores de cita en español que `prepareMail` tiene que reconocer.

### Glosario (español → inglés)

| Español | Inglés |
|---|---|
| usuario, sesión, cuenta, verificación | user, session, account, verification |
| correo (módulo) | mail |
| conversación, hilo | thread |
| carpeta | folder |
| etiqueta (Gmail) | label |
| bandeja de entrada | inbox |
| remitente / remitente personal | sender / personal sender |
| de, asunto, cuerpo, extracto, enlace, fecha | from, subject, body, snippet, link, date |
| plazo | deadline |
| qué pide | ask |
| clasificar, clasificación, clasificador | classify, classification, classifier |
| confianza (alta, media, baja) | confidence (high, medium, low) |
| dudoso, ordenado | uncertain, sorted |
| mover, marcar, nada | move, tag, none |
| resumen | summary |
| armar, entregar | build, deliver |
| corrida | run |
| procesar, procesamiento | process, processing |
| almacén, contrato | store, contract |
| conector | connector |
| idioma, textos, perfil | language, texts, profile |
| permiso (OAuth) | scope |
| proveedor | provider |
| evaluación, caso etiquetado, acierto | evaluation, labeled case, hit |
| movido por error | wrongly moved |
| tope | limit |
| vista, botón, formulario, esqueleto, inicio | view, button, form, skeleton, home |
| obtener, verificar, asegurar, insertar | get, verify, ensure, insert |
| agregar, quitar, listar, guardar, leer | add, remove, list, save, read |
| elegir, cambiar, sincronizar, normalizar | pick, change, sync, normalize |
| aplicar, decidir, calcular | apply, decide, compute |
| `ErrorDeX` | `XError` |

### Valores de contrato

| Qué | Antes | Después | Dónde vive |
|---|---|---|---|
| Clave de carpeta | `requiere_accion`, `por_responder`, `informativo`, `administracion`, `notificaciones`, `newsletters`, `personal` | `action_required`, `to_reply`, `fyi`, `admin`, `notifications`, `newsletters`, `personal` | base (`carpetas.clave`), JSON de resúmenes, archivo de evaluación |
| Confianza | `alta`, `media`, `baja` | `high`, `medium`, `low` | base (`mails_procesados.confianza`) |
| Acción sobre un hilo | `mover`, `marcar`, `nada` | `move`, `tag`, `none` | memoria |
| Estado de "Procesar ahora" | `ok`, `reconectar`, `error` | `ok`, `reconnect`, `error` | memoria |
| Últimos mails | `ok`, `reconectar` | `ok`, `reconnect` | memoria |
| Formulario de remitentes | `inicial`, `ok`, `error` | `idle`, `ok`, `error` | memoria |
| Agregar remitente | `agregado`, `ya-estaba`, `tope` | `added`, `already-added`, `limit` | memoria |
| Resumen de la corrida | `entregado`, `sin-mails`, `fallo` | `delivered`, `no-mails`, `failed` | memoria |
| Motivo de "Conectar Gmail" | `nuevo`, `reconectar`, `error` | `new`, `reconnect`, `error` | memoria |
| Variante del esqueleto | `pagina`, `bloque` | `page`, `block` | memoria |
| Variable de entorno | `CLAUDE_MODELO_CLASIFICACION` | `CLAUDE_CLASSIFICATION_MODEL` | `.env` del autor |
| Cookie de idioma | `inboxa-idioma` | `inboxa-language` | navegador |
| Scripts npm | `test:integracion`, `eval:exportar`, `eval:clasificacion` | `test:integration`, `eval:export`, `eval:classification` | `package.json` |
| Flags de los scripts | `--cantidad --dias --reemplazar`, `--modelo --idioma --precio-entrada --precio-cache-leida --precio-salida` | `--count --days --replace`, `--model --language --input-price --cache-read-price --output-price` | consola |
| Archivo de evaluación | `evals/clasificacion/mails.local.json` | `evals/classification/mails.local.json` | disco del autor (ignorado por git) |

### Base de datos

- Los modelos y campos de Prisma pasan a inglés.
- Todo `@map`/`@@map` existente se conserva. Los 13 campos que no tenían `@map` y cambian de
  nombre reciben `@map("<nombre viejo>")`.
- `prisma migrate diff` contra la base real tiene que decir "No difference detected".
- Better Auth queda con sus nombres por defecto: sin `modelName` y sin `fields`.
- Una sola migración nueva, solo de datos: dos `UPDATE`, con el SQL inverso en un comentario.
  Se aplica con `prisma migrate deploy`, que nunca ofrece resetear la base.

### Resúmenes guardados

- Antes del codemod, la forma del JSON se fija con un lector y un escritor de claves
  explícitas. Así renombrar los tipos no cambia lo que se guarda.
- En la fase de valores, lo nuevo se guarda en inglés.
- El lector acepta las dos formas. La vieja se reconoce por la clave `requiereAccion` y se
  traduce, incluidas las claves de carpeta.
- Una fila que no es de ninguna de las dos formas tira un error claro. Hoy un cast deja pasar
  basura.
- El lector legado se puede borrar más adelante, junto con una migración que reescriba las
  filas viejas.

### Archivo de evaluación

- Un script único (no se versiona) convierte el archivo a `evals/classification/` y deja el
  original intacto como respaldo.
- Se verifica que:
  - haya la misma cantidad de mails, con los mismos ids y en el mismo orden;
  - el histograma de etiquetas coincida, traducido uno a uno;
  - el lector nuevo lo acepte.
- El script solo imprime cantidades, nunca el contenido de un mail.

## Cómo se prueba que no se rompió nada

1. **Goldens antes de tocar nada**: archivos de snapshot que cada fase tiene que dejar
   idénticos.
   - el pedido completo a Claude, en `es` y en `en`;
   - el mail de resumen, en `en` y `es`: asunto, texto y HTML;
   - todos los textos de la interfaz, como lista de valores sin claves;
   - el HTML de las vistas síncronas.

   Solo la fase de nombres cambia, a propósito, los 3 ids de HTML en español.
2. **Diff de tokens** en las fases mecánicas. Compara cada archivo con su versión anterior,
   sin comentarios ni espacios.
   - Mover archivos: solo cambian rutas de import.
   - Renombrar: solo identificadores y una lista revisada de strings.
   - Traducir: solo strings.
3. **Misma cantidad de tests por archivo** que al empezar: 344 unitarios y los de integración.
4. **Chequeos de cada fase**: tipos, lint, build, tests unitarios y de integración.
5. **Cantidades de la base**, antes y después de la migración de datos. Solo claves y números.
6. **Detector de español**: al final no queda ningún identificador, comentario o string en
   español fuera de los lugares permitidos.
7. **Revisión final** de toda la rama por un revisor nuevo.
8. **Prueba manual del autor**: resúmenes viejos, remitentes, "Procesar ahora", etiquetas de
   Gmail, selector de idioma y una evaluación con Haiku por ~1 centavo.

## Lo que queda a criterio del que implementa

- Los nombres de variables locales que no están en las tablas del plan siguen el glosario.
- Si dos nombres chocan en un archivo, se elige uno más específico y se anota la decisión.
- Las herramientas del renombre (codemod, diff de tokens, detector, contador de la base)
  viven en el workspace ignorado del plan y no se versionan.
- Al final se borran los goldens que solo sirvieron para el renombre (textos y vistas). Se
  quedan los del pedido a Claude y el mail de resumen, que vigilan lo que sale de la app.
