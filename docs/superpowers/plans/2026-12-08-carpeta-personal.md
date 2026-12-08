# Carpeta Personal y ajuste del prompt — plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Sumar la carpeta `personal` (etiqueta y queda en la bandeja) y corregir el prompt del clasificador.
**Architecture:** La carpeta se agrega a `CARPETAS_POR_DEFECTO`; el resto del sistema (upsert, etiquetas, decidirAccion, resumen, evaluación) ya trabaja sobre esa lista.
**Tech Stack:** TypeScript, Vitest.
**Spec:** `docs/superpowers/specs/2026-12-08-carpeta-personal-design.md`

## Global Constraints
- Nombre visible "Personal" en `en.ts` y `es.ts` (`satisfies Record<ClaveCarpeta, string>`).
- `personal`: `quedaEnBandeja: true`, `orden: 7`.
- Las instrucciones siguen sin datos del mail (caché) y en español.

## Review Focus
- Un mail `personal` con confianza alta NO sale de la bandeja (se marca).
- Esperado `personal` y movido a otra carpeta con confianza alta cuenta como "movido por error".
- El archivo de evaluación acepta `"personal"` como `carpetaEsperada`.

---

### Task 1: Carpeta `personal`
**Files:** `src/lib/procesamiento/carpetas.ts`, `carpetas.test.ts`, `src/lib/idioma/textos/en.ts`, `es.ts`, `src/lib/procesamiento/procesar-bandeja.test.ts`

- [ ] Test: `carpetas.test.ts` espera 7 claves (…, `newsletters`, `personal`), órdenes 1–7, y `quedaEnBandeja` en `["requiere_accion", "personal"]`; `nombreDeEtiqueta("personal", "es") === "Inboxa/Personal"`, `nombreDeCarpeta("personal","en") === "Personal"`.
- [ ] Test en `procesar-bandeja.test.ts`: un mail clasificado `personal`, alta → se marca, no se mueve (sigue en INBOX del `ConectorEnMemoria`).
- [ ] Ver fallar; agregar la definición (descripción: mail de una persona cercana sobre asuntos personales, no de trabajo: pareja, familia, amigos, documentos o datos propios como CV, DNI, turnos médicos) y los textos.
- [ ] `npm test` verde. Commit `feat: carpeta Personal que queda en la bandeja`.

### Task 2: Prompt
**Files:** `src/lib/ia/instrucciones.ts`, `src/lib/ia/instrucciones.test.ts` (nuevo)

- [ ] Tests: el texto contiene la regla de verificar correo → `requiere_accion` y el ejemplo "Verify your email address"; contiene el criterio notificaciones vs newsletters; contiene la regla de prioridad personal vs requiere_accion; no cambia entre llamadas con las mismas carpetas.
- [ ] Ver fallar; editar las instrucciones (secciones "Cómo decidir" y "Ejemplos"); actualizar el comentario de tamaño.
- [ ] `npm test` verde. Commit `feat: prompt con verificación de correo, personal y notificaciones vs newsletters`.

### Task 3: Evaluación
**Files:** `src/lib/evaluacion/metricas.ts`, `metricas.test.ts`, `reporte.ts`, `archivo.test.ts`

- [ ] Tests: esperado `personal` y obtenido `newsletters` alta → en `movidosPorError`; esperado `personal` obtenido `requiere_accion` alta → no; `leerArchivo` acepta `"personal"`.
- [ ] Ver fallar; `movidosPorError` usa "la carpeta esperada se queda en la bandeja" en vez de `=== "requiere_accion"`; ajustar el texto del reporte ("debían quedar en la bandeja").
- [ ] `npm test`, `npm run lint`, `npm run build` verdes. Commit `feat: la evaluación cuenta como error esconder un mail personal`.
