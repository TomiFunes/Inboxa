# Diseño — Fase 3c: evaluación del clasificador (Opus contra Haiku)

Completa la sección "Set de evaluación" de `2026-12-07-clasificacion-y-resumen-design.md`.

## Intención

Elegir con datos qué modelo clasifica en la Fase 4, antes de que Inboxa corra solo todas las
mañanas. Interesa sobre todo **cuántas veces un mail que pide acción sale de la bandeja por error**
(el peor error posible), y después los aciertos y el costo. El resultado también se muestra en el
README del portfolio.

## Decisiones del usuario

- **El etiquetado empieza en blanco:** el archivo no trae la respuesta de la IA, así el usuario no
  se ancla en ella y los aciertos no salen inflados.
- **Los scripts son de Node y corren con `tsx`** (`scripts/eval/`). Reutilizan el código de la
  app sin tocar el producto. Quedan descartadas la ruta de la app que solo existe en desarrollo
  (riesgo de que llegue a producción) y los "tests" de Vitest que gastan plata (confunden).

## Cómo funciona

### `npm run eval:exportar -- --email <tu email> [--cantidad 50] [--dias 30] [--reemplazar]`
- Busca el usuario por email y obtiene su conector con `obtenerConectorDeCorreo`.
- Lista los mails de los últimos `--dias` días, **incluidos los archivados** (los que Inboxa ya
  ordenó). Saca los enviados, los borradores, el spam, la papelera y los resúmenes de Inboxa
  (`AlmacenResumenes.mailsInsertados`).
- Toma el más nuevo de cada conversación, igual que el producto, hasta `--cantidad`.
- Cada mail pasa por `prepararMail`: lo que se guarda es exactamente lo que vería la IA.
- Escribe `evals/clasificacion/mails.local.json`:
  `{ carpetas: [{ clave, descripcion }], mails: [{ id, de, asunto, fecha, cuerpo, carpetaEsperada: null }] }`.
- **Si el archivo ya existe, no lo pisa** (se perdería el etiquetado), salvo con `--reemplazar`.
- `.gitignore`: `*.local.json` dentro de `evals/`. Los mails reales nunca se suben.

### Etiquetado (a mano)
- El usuario completa `carpetaEsperada` con una clave de `carpetas`. Los que quedan en `null` se
  saltean, con un aviso.

### `npm run eval:clasificacion -- --modelo <id> [--precio-entrada N --precio-cache-leida N --precio-salida N] [--idioma es]`
- Valida el archivo: una clave inválida corta con un mensaje que dice qué mail la tiene.
- Clasifica con `ClasificadorClaude` real: el primero solo (escribe el caché) y el resto de a 5,
  como el producto.
- Muestra en la consola:
  - **Movidos por error:** se esperaba `requiere_accion` y la IA dio otra carpeta con confianza
    `alta`. El objetivo es 0.
  - **Precisión de lo que se movería:** de los clasificados con confianza alta, cuántos acertaron.
  - **Aciertos** en total y por carpeta, y **proporción de dudosos** (confianza no alta).
  - **Tokens** (entrada, caché leída, caché escrita, salida) y **costo** si se pasan precios.
    Los precios (USD por millón de tokens) van por argumento: no hay IDs de modelo ni precios en
    el código. La caché leída tiene su propio precio (`--precio-cache-leida`), porque cambia según
    el modelo; la escrita vale 1,25× la entrada (caché de 5 minutos). *Corregido durante la
    implementación: la primera versión suponía 0,1× fijo para la leída.*
- Guarda el detalle de cada mail fallado en
  `evals/clasificacion/resultados/<modelo>-<fecha>.local.json` (tiene asuntos reales: local).
- Gasta plata real: se corre a mano, nunca en CI.

### Cambios en el código de la app
- `OpcionesListado.incluirArchivados?: boolean`. En Gmail cambia `in:inbox` por
  `-in:sent -in:drafts -in:spam -in:trash`. El conector en memoria deja de filtrar por `INBOX`.
- `ClasificadorClaude.consumo`: suma de tokens de todas sus llamadas, para medir el costo.
- Funciones puras testeadas: leer y validar el archivo, calcular las métricas, calcular el costo,
  formatear el reporte y leer los argumentos. Los scripts son solo pegamento entre ellas.
- Dependencia de desarrollo nueva: `tsx`, con `--conditions=react-server` (así `server-only` no
  corta) y `--env-file=.env`.

## Fuera de alcance
- Elegir el modelo: lo decide el usuario con el reporte.
- Evaluar la calidad de "qué pide" y del plazo: se miden solo la carpeta y la confianza.
- Correr la evaluación en CI.
