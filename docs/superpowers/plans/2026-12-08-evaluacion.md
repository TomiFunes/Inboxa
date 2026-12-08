# Fase 3c — Evaluación del clasificador: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dos comandos locales. `eval:exportar` baja tus mails, ya preparados, a un JSON local para etiquetarlos a mano. `eval:clasificacion` los clasifica con un modelo real y reporta los movidos por error, la precisión, los aciertos, los dudosos y el costo.

**Architecture:**
- La lógica vive en funciones puras en `src/lib/evaluacion/`, testeadas con Vitest.
- Los scripts de `scripts/eval/` solo unen esas funciones con el conector, el clasificador y la base reales.
- Corren con `tsx --conditions=react-server --env-file=.env`.

**Tech Stack:** TypeScript, tsx (nuevo, dependencia de desarrollo), Vitest, Prisma, Gmail REST, `@anthropic-ai/sdk` (solo dentro de `src/lib/ia/`).

**Spec:** `docs/superpowers/specs/2026-12-08-evaluacion-design.md`

## Global Constraints

- Los mails reales nunca se suben. `evals/**/*.local.json` va en el `.gitignore`.
- No se escriben IDs de modelo ni precios en el código: llegan por argumento (`--modelo`, `--precio-entrada`, `--precio-salida`).
- Las reglas de arquitectura también rigen en `scripts/`:
  - Gmail solo se usa dentro de `src/lib/correo/`, a través de `obtenerConectorDeCorreo`.
  - El SDK de Anthropic solo se importa dentro de `src/lib/ia/`.
  - Better Auth solo se importa dentro de `src/lib/auth/`.
- En el código: identificadores, comentarios y mensajes de consola en español.
- Correr Vitest con `powershell -NoProfile -Command "npx vitest run <ruta>"`.
- Commits con Conventional Commits que terminan con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Los scripts reales gastan plata o leen Gmail: no se corren en los tests ni en CI. Solo los corre el usuario, a mano.

## Review Focus

1. **Volver a correr `eval:exportar` con un archivo ya etiquetado** no lo pisa (sin `--reemplazar`), y el mensaje lo explica (Task 4).
2. **Archivo mal editado a mano** (JSON inválido, una clave que no existe, falta `mails`): el error dice qué está mal y en qué mail, nunca un stack trace de `JSON.parse` sin contexto (Task 4).
3. **Un mail que falla en la API** (por ejemplo, un 529) no corta la evaluación. Se cuenta aparte y no entra en las métricas como un error del modelo (Task 5).
4. **Los resúmenes de Inboxa, los enviados y el spam** no entran en el export (Tasks 2 y 4).
5. **El costo usa los cuatro tipos de tokens** (entrada, caché leída, caché escrita, salida), cada uno con su multiplicador (Task 5).

---

### Task 1: Base para scripts: `tsx`, comandos y lint

**Files:**
- Modify: `package.json`, `.gitignore`, `eslint.config.mjs`, `tsconfig.json` (solo si `scripts/` no queda incluido)
- Create: `scripts/eval/humo.ts` (temporal: se borra en esta misma tarea)

- [ ] **Step 1: Instalar y probar.**
  - Correr `npm install -D tsx`.
  - Crear `scripts/eval/humo.ts`, que importa `obtenerConectorDeCorreo` de `@/lib/correo/conector` y `ClasificadorClaude` de `@/lib/ia/clasificador-claude`, imprime `"ok"` y termina.
  - Correr `npx tsx --conditions=react-server --env-file=.env scripts/eval/humo.ts`.
  - Expected: imprime `ok`, sin el error "This module cannot be imported from a Client Component" de `server-only` y sin errores de alias `@/`.
  - Si falla, investigar la causa (systematic-debugging) antes de seguir. Esta tarea existe para confirmar que el enfoque funciona.
- [ ] **Step 2: Configurar los comandos.**
  - En `package.json`:
    - `"eval:exportar": "tsx --conditions=react-server --env-file=.env scripts/eval/exportar.ts"`
    - `"eval:clasificacion": "tsx --conditions=react-server --env-file=.env scripts/eval/clasificar.ts"`
  - En `.gitignore`: `evals/**/*.local.json`, con un comentario ("mails reales: nunca se suben").
  - En `eslint.config.mjs`: el primer bloque pasa a cubrir también `scripts/**/*.ts`, así las mismas reglas de arquitectura rigen en los scripts.
  - Borrar `humo.ts`.
- [ ] **Step 3: Verificar el lint.**
  - Correr `npm run lint`. Expected: sin errores.
  - Probar la regla: crear un `scripts/eval/x.ts` que importe `@anthropic-ai/sdk` y correr `npx eslint scripts/eval/x.ts`. Expected: error `soloAnthropicEnIA`.
  - Borrar `x.ts`.
- [ ] **Step 4: Commit** con el mensaje `chore: correr scripts de evaluación con tsx`.

### Task 2: Listar también los archivados

**Files:**
- Modify: `src/lib/correo/tipos.ts`, `src/lib/correo/gmail/gmail-connector.ts`, `src/lib/correo/en-memoria.ts`
- Test: `src/lib/correo/gmail/gmail-connector.test.ts`, `src/lib/correo/en-memoria.test.ts`

**Interfaces:**
- Produces: `OpcionesListado.incluirArchivados?: boolean`, con valor por defecto `false`.

- [ ] **Step 1: Escribir los tests.**
  - **Gmail:** con `incluirArchivados: true`, la `q` es `-in:sent -in:drafts -in:spam -in:trash after:50`. Sin la opción, la `q` sigue siendo `in:inbox after:50`.
  - **Memoria:** con `incluirArchivados: true`, lista también un mail que solo tiene `["Label_1"]`. Sin la opción, no lo lista.
- [ ] **Step 2: Correr `npx vitest run src/lib/correo`.**
  - Expected: FAIL.
  - Implementar.
  - Volver a correr. Expected: PASS.
- [ ] **Step 3: Commit** con el mensaje `feat: listar también los mails archivados`.

### Task 3: Consumo de tokens del clasificador

**Files:**
- Modify: `src/lib/ia/clasificador-claude.ts`
- Test: `src/lib/ia/clasificador-claude.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type ConsumoTokens = { entrada: number; cacheLeida: number; cacheEscrita: number; salida: number };
  ClasificadorClaude.consumo: ConsumoTokens  // acumulado de todas sus llamadas; empieza en 0
  ```

- [ ] **Step 1: Escribir el test.**
  - Usar el cliente falso del archivo, que devuelve `usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }`.
  - Hacer dos llamadas, la segunda con `cache_read_input_tokens: 900`.
  - Expected: `consumo` vale `{ entrada: 20, cacheLeida: 900, cacheEscrita: 0, salida: 10 }`.
  - Un `null` en los campos de caché cuenta como 0.
- [ ] **Step 2: Correr el test, verlo fallar, implementar y verlo pasar.**
  - El acumulado se suma en el mismo lugar donde hoy se escribe el log `[ia] caché:`.
- [ ] **Step 3: Commit** con el mensaje `feat: el clasificador acumula los tokens que usa`.

### Task 4: Archivo de evaluación: exportar y validar

**Files:**
- Create: `src/lib/evaluacion/archivo.ts`
- Test: `src/lib/evaluacion/archivo.test.ts`

**Interfaces:**
- Consumes: `Mail`, `prepararMail`, `CARPETAS_POR_DEFECTO` y `ClaveCarpeta`.
- Produces:
  ```ts
  export type MailEvaluado = { id: string; de: string; asunto: string; fecha: string /* ISO */; cuerpo: string; carpetaEsperada: ClaveCarpeta | null };
  export type ArchivoEvaluacion = { carpetas: { clave: ClaveCarpeta; descripcion: string }[]; mails: MailEvaluado[] };
  export function seleccionarParaEvaluar(mails: Mail[], excluir: Set<string>, cantidad: number): Mail[]
  //  → el más nuevo por conversación, sin los ids de `excluir`, los más nuevos primero, hasta `cantidad`
  export function armarArchivo(mails: Mail[]): ArchivoEvaluacion   // pasa cada mail por prepararMail
  export class ErrorArchivoEvaluacion extends Error {}
  export function leerArchivo(texto: string): { casos: (MailEvaluado & { carpetaEsperada: ClaveCarpeta })[]; sinEtiqueta: number }
  ```

- [ ] **Step 1: Escribir los tests.**
  - `seleccionarParaEvaluar`:
    - Con 2 mensajes del mismo hilo, se queda con el más nuevo.
    - Excluye los ids que están en `excluir`.
    - Respeta `cantidad`.
  - `armarArchivo`:
    - `carpetas` trae las 6 claves, en el orden de `CARPETAS_POR_DEFECTO`, con su descripción.
    - Cada mail tiene `carpetaEsperada: null`.
    - `cuerpo` es el resultado de `prepararMail`: un cuerpo con la cita `"El lun, Ana escribió:\n> hola"` no conserva la cita.
    - `fecha` está en formato ISO.
  - `leerArchivo`:
    - Separa los mails etiquetados (`casos`) y cuenta los que tienen `null` (`sinEtiqueta`).
    - Con un JSON inválido, lanza `ErrorArchivoEvaluacion` con un mensaje que contiene `"JSON"`.
    - Si falta `mails`, lanza `ErrorArchivoEvaluacion`.
    - Si `carpetaEsperada` es `"facturas"` en el mail con id `m7`, el error menciona `m7`, `"facturas"` y las claves válidas.
- [ ] **Step 2: Correr `npx vitest run src/lib/evaluacion`.**
  - Expected: FAIL.
  - Implementar. Validar con zod; está permitido, porque zod no es el SDK de Anthropic.
  - Volver a correr. Expected: PASS.
- [ ] **Step 3: Commit** con el mensaje `feat: archivo de evaluación para etiquetar a mano`.

### Task 5: Métricas, costo y reporte

**Files:**
- Create: `src/lib/evaluacion/metricas.ts`, `src/lib/evaluacion/reporte.ts`
- Test: `src/lib/evaluacion/metricas.test.ts`, `src/lib/evaluacion/reporte.test.ts`

**Interfaces:**
- Consumes: `Clasificacion` y `ConsumoTokens` (Task 3), y `MailEvaluado` (Task 4).
- Produces:
  ```ts
  export type ResultadoCaso = { caso: MailEvaluado & { carpetaEsperada: ClaveCarpeta }; obtenido: Clasificacion | null /* null = falló la API */ };
  export type Metricas = {
    total: number; fallidos: number; aciertos: number;
    porCarpeta: Partial<Record<ClaveCarpeta, { total: number; aciertos: number }>>;
    dudosos: number;                 // confianza distinta de "alta" (incluye carpeta null)
    movidosPorError: ResultadoCaso[]; // esperada requiere_accion, obtenida otra con confianza alta
    conConfianzaAlta: number; aciertosConConfianzaAlta: number;
    errores: ResultadoCaso[];        // obtenida ≠ esperada (para el detalle local)
  };
  export function calcularMetricas(resultados: ResultadoCaso[]): Metricas
  export function costoEnDolares(consumo: ConsumoTokens, precios: { entrada: number; salida: number }): number
  //  = (entrada·pE + cacheLeida·0.1·pE + cacheEscrita·1.25·pE + salida·pS) / 1e6
  export function formatearReporte(m: Metricas, consumo: ConsumoTokens, opciones: { modelo: string; costo: number | null; sinEtiqueta: number }): string
  ```

- [ ] **Step 1: Tests de `calcularMetricas`**, con 6 resultados:
  - 1 `requiere_accion` acertado con confianza alta.
  - 1 `requiere_accion` dado como `informativo` con confianza alta: **movido por error**.
  - 1 `requiere_accion` dado como `informativo` con confianza media: **no** es movido por error, pero sí es dudoso y error.
  - 1 `newsletters` acertado con confianza alta.
  - 1 `notificaciones` con `carpeta: null` y confianza baja: dudoso y error.
  - 1 con `obtenido: null`: va a `fallidos` y no entra en el resto de las métricas.

  Valores esperados:
  - `total` 5, `fallidos` 1, `aciertos` 2, `dudosos` 2.
  - `movidosPorError` tiene 1 elemento.
  - `conConfianzaAlta` 3 y `aciertosConConfianzaAlta` 2.
  - `porCarpeta.requiere_accion` vale `{ total: 3, aciertos: 1 }`.
  - `errores` tiene 3 elementos.
- [ ] **Step 2: Tests de `costoEnDolares`.**
  - `{ entrada: 1_000_000, cacheLeida: 1_000_000, cacheEscrita: 1_000_000, salida: 1_000_000 }` con los precios `{ entrada: 5, salida: 25 }` da `5 + 0.5 + 6.25 + 25 = 36.75`.
  - Con todo en 0, da 0.
- [ ] **Step 3: Tests de `formatearReporte`.**
  - El texto contiene el modelo y `"Movidos por error: 1"`.
  - Contiene los aciertos como `"2/5 (40%)"` y la precisión de lo movido como `"2/3 (67%)"`.
  - Contiene los dudosos, los tokens y el costo como `"$36.75"`.
  - Con `costo: null`, dice que no se pasaron precios.
  - Con `fallidos > 0`, menciona cuántos fallaron en la API.
  - Con `sinEtiqueta > 0`, avisa cuántos se saltearon.
  - Con `movidosPorError` no vacío, lista el asunto de cada uno, porque es lo que el usuario tiene que revisar.
- [ ] **Step 4: Correr los tests.**
  - Expected: FAIL.
  - Implementar.
  - Volver a correr. Expected: PASS.
- [ ] **Step 5: Commit** con el mensaje `feat: métricas y reporte de la evaluación`.

### Task 6: Los scripts y la documentación

**Files:**
- Create: `src/lib/evaluacion/argumentos.ts`, `scripts/eval/exportar.ts`, `scripts/eval/clasificar.ts`
- Modify: `CLAUDE.md`, `README.md`, `README.es.md`
- Test: `src/lib/evaluacion/argumentos.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export function leerArgumentos(argv: string[]): Record<string, string | true>
  //  "--modelo x --reemplazar" → { modelo: "x", reemplazar: true }
  ```

- [ ] **Step 1: Tests de `leerArgumentos`.**
  - Valores con `--clave valor`.
  - Flags sueltas como `true`.
  - Se ignora todo lo que no empieza con `--`.
  - `--precio-entrada 5` devuelve `{ "precio-entrada": "5" }`.
- [ ] **Step 2: Correr el test, verlo fallar, implementar y verlo pasar.**
- [ ] **Step 3: Escribir `exportar.ts` como pegamento.**
  - Sin `--email`, muestra el uso del comando y termina con código 1.
  - Busca el usuario con `obtenerDb().usuario.findUnique({ where: { email } })`.
  - Obtiene el conector con `obtenerConectorDeCorreo`. Si devuelve `null`, muestra "conectá Gmail en el panel".
  - Llama a `listarMailsDesde(desde, { incluirArchivados: true, limite: cantidad * 4 })`.
  - Excluye los resúmenes con `new AlmacenResumenesPrisma().mailsInsertados`.
  - Aplica `seleccionarParaEvaluar` y después `armarArchivo`.
  - Si el archivo existe y no se pasó `--reemplazar`, termina con un mensaje claro.
  - Si no, crea la carpeta y escribe el JSON con 2 espacios de indentación.
  - Muestra cuántos mails exportó y el siguiente paso.
- [ ] **Step 4: Escribir `clasificar.ts` como pegamento.**
  - Sin `--modelo`, muestra el uso del comando y termina con código 1.
  - Lee el archivo con `leerArchivo`. Si lanza `ErrorArchivoEvaluacion`, muestra el mensaje y termina con código 1.
  - Crea `new ClasificadorClaude({ modelo })`.
  - Las carpetas para la IA salen del archivo.
  - Clasifica el primer caso solo y el resto con `enParalelo(resto, 5, …)`. Un caso rechazado da `obtenido: null`.
  - El `MailParaIA` se arma con `fecha: new Date(caso.fecha)`.
  - Muestra el reporte con `formatearReporte`.
  - Escribe `evals/clasificacion/resultados/<modelo>-<fecha ISO sin ":">.local.json` con `{ metricas, consumo }`.
  - Silencia el log `[ia] caché:` con `console.info = () => {}` dentro del script, para que no tape el reporte.
- [ ] **Step 5: Verificar.**
  - Correr `npx tsc --noEmit`, `npm run lint` y `powershell -NoProfile -Command "npm test"`. Expected: todo en verde.
  - Correr `npm run eval:clasificacion` sin argumentos. Expected: muestra el uso y termina con código 1, sin llamar a la API.
- [ ] **Step 6: Documentar.**
  - En `CLAUDE.md`, sección Comandos:
    - `eval:exportar` y `eval:clasificacion`, con sus argumentos.
    - Una advertencia de que gastan plata y leen Gmail.
    - La lógica está en `src/lib/evaluacion/`.
  - En `README.md` y `README.es.md`: una sección corta, "Evaluating the classifier" / "Evaluación del clasificador", con los dos comandos, cómo se etiqueta y qué mide cada métrica.
- [ ] **Step 7: Commit** con el mensaje `feat: scripts para evaluar el clasificador`.

## Verificación manual (la hace el usuario)

1. `npm run eval:exportar -- --email <tu email>`: crea `evals/clasificacion/mails.local.json` y `git status` no lo muestra.
2. Etiquetar a mano los mails.
3. `npm run eval:clasificacion -- --modelo claude-opus-5-5 --precio-entrada <p> --precio-salida <p>` y lo mismo con Haiku. Comparar los dos reportes.
