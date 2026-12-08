# Remitentes personales — plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** El usuario elige direcciones "personales"; sus mails van a `personal` (alta) salvo que la IA diga `requiere_accion`.
**Architecture:** Nuevo módulo `src/lib/remitentes/` (normalizar, regla pura, almacén con contrato). `procesarBandeja` recibe el almacén por dependencia y corrige la clasificación antes de decidir la acción. Panel: sección con lista + agregar/quitar vía Server Actions.
**Tech Stack:** Next.js 16 (Server Actions, `useActionState`), Prisma 7, zod, Vitest.
**Spec:** `docs/superpowers/specs/2026-12-08-remitentes-personales-design.md`

## Global Constraints
- Comparación por dirección exacta, normalizada a minúsculas y sin espacios; se guarda normalizada.
- `@@unique([usuarioId, email])`, cascada con el usuario, tope `MAX_REMITENTES_PERSONALES = 200`.
- `requiere_accion` de la IA gana; cualquier otra salida (incluida `carpeta: null`) → `personal`, `alta`; `quePide` y `plazo` se conservan.
- Server Actions llaman a `verificarSesion()` y usan el `user.id` de la sesión (nunca uno del formulario).
- Todo texto visible en `en.ts`/`es.ts`; sin literales en JSX. Botones de cliente reciben solo sus strings.
- El núcleo no guarda nada del mail nuevo; `docs/privacidad.md` documenta la lista.

## Review Focus
- `de` con formatos raros: `"Apellido, Nombre" <x@y.com>`, sin nombre, mayúsculas → se extrae bien la dirección.
- Agregar un email inválido o vacío → error visible, nada se guarda.
- Agregar uno repetido → no duplica, no da error.
- Quitar con un id de otro usuario → no borra nada.
- Lista vacía → `procesarBandeja` se comporta igual que antes (no consulta de más por mail).

---

### Task 1: Regla pura y normalización
**Files:** Create `src/lib/remitentes/regla.ts`, `regla.test.ts`
**Produces:**
- `normalizarEmail(texto: string): string | null` — minúsculas, sin espacios; `null` si no es email (zod `.email()`).
- `direccionDe(de: string): string | null` — extrae la dirección de `Mail.de` ("Nombre <a@b>", `"A, B" <a@b>`, "a@b") y la normaliza.
- `aplicarRemitentesPersonales(c: Clasificacion, de: string, personales: ReadonlySet<string>): Clasificacion`

- [ ] Tests: `direccionDe` en los 3 formatos + mayúsculas + sin email (`"Sistema"` → null); `normalizarEmail(" Mili@Gmail.com ")` → `"mili@gmail.com"`, `"no-es-mail"` → null; `aplicar…`: remitente en la lista y IA `informativo/baja` → `personal/alta` con el mismo `quePide`; IA `requiere_accion/media` → sin cambios; IA `carpeta: null` → `personal/alta`; remitente fuera de la lista → sin cambios.
- [ ] Ver fallar → implementar → verde. Commit `feat: regla de remitentes personales`.

### Task 2: Almacén (memoria + Prisma) con contrato
**Files:** `prisma/schema.prisma` (modelo `RemitentePersonal` → tabla `remitentes_personales`, relación en `Usuario`), migración `remitentes_personales`; Create `src/lib/remitentes/almacen.ts` (interfaz + `AlmacenRemitentesEnMemoria`), `almacen-prisma.ts`, `contrato-almacen.ts`, `almacen.test.ts`, `almacen-prisma.int.test.ts`
**Produces:** `type RemitentePersonal = { id: string; email: string }` y

```ts
interface AlmacenRemitentes {
  listar(usuarioId: string): Promise<RemitentePersonal[]>; // orden por email
  agregar(usuarioId: string, email: string): Promise<"agregado" | "ya-estaba" | "tope">; // email ya normalizado
  quitar(usuarioId: string, id: string): Promise<void>; // solo si es del usuario
}
```
- [ ] Tests de contrato: lista vacía; agregar dos y listar ordenado; repetido → `"ya-estaba"` y una sola fila; tope (con 200 → `"tope"`; en el contrato se prueba con un tope inyectable `crear({ tope: 2 })`); `quitar` de otro usuario no borra; cada usuario ve solo lo suyo.
- [ ] Ver fallar → implementar (Prisma: `upsert`/`create` con chequeo de `count`; `quitar` con `deleteMany({ where: { id, usuarioId } })`) → `npm run db:migrate -- --name remitentes_personales` → `npm test` y `npm run test:integracion` verdes. Commit `feat: almacén de remitentes personales`.

### Task 3: Enganche en la corrida
**Files:** `src/lib/procesamiento/procesar-bandeja.ts`, `procesar-bandeja.test.ts`, `src/lib/procesamiento/crear.ts`
**Consumes:** Task 1 y 2.
- `DependenciasProcesamiento.remitentes?: Pick<AlmacenRemitentes, "listar">` (opcional: sin él, lista vacía). Se lista UNA vez por corrida, antes de clasificar, y se arma un `Set` de emails.
- En `procesar`, `aplicarRemitentesPersonales` va entre `clasificar` y `decidirAccion`.
- [ ] Tests: remitente en la lista + IA `informativo/alta` → la conversación queda en INBOX con la etiqueta Personal y el registro guarda `personal`; IA `requiere_accion` → etiqueta Requiere acción; sin `remitentes` en deps → igual que antes; `listar` se llama una sola vez con 3 mails.
- [ ] Ver fallar → implementar; en `crear.ts` pasar `new AlmacenRemitentesPrisma()` → verde. Commit `feat: la corrida respeta los remitentes personales`.

### Task 4: Panel
**Files:** Create `src/app/panel/acciones-remitentes.ts` (+ test), `vista-remitentes.tsx` (+ test), `formulario-remitente.tsx` (cliente); Modify `page.tsx`, `en.ts`, `es.ts`, `docs/privacidad.md`, `README.md`/`README.es.md` si listan funcionalidades.
**Produces:**
- `agregarRemitente(estado: EstadoRemitente, form: FormData): Promise<EstadoRemitente>` con `EstadoRemitente = { estado: "inicial" } | { estado: "ok" } | { estado: "error"; mensaje: string }`; mensajes: email inválido, tope.
- `quitarRemitente(id: string): Promise<void>` (form action con `bind`).
- Ambas: `verificarSesion()`, `refresh()` tras cambiar.
- Textos `remitentes: { titulo, explicacion, placeholder, agregar, quitar, vacio, emailInvalido, tope }`.
- [ ] Tests: acciones con `verificarSesion` y almacén falsos (mock del módulo, como `acciones.test.ts`): inválido → error y no llama a `agregar`; válido → normaliza y llama con el id de la sesión; tope → mensaje. Vista: lista con botón quitar por fila, mensaje de vacío, un test en `"es"`.
- [ ] Ver fallar → implementar; `SeccionRemitentes` dentro de `<Suspense fallback={<Esqueleto variante="bloque" />}>` → `npm test`, `npm run lint`, `npm run build` verdes. Commit `feat: el panel deja elegir remitentes personales`.
