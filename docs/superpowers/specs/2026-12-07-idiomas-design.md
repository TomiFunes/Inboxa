# Diseño — Inboxa en inglés y español

Fecha: 2026-12-07 · Estado: revisado, pendiente de aprobación

## Intención

Inboxa es el proyecto de portfolio del autor y lo van a mirar **reclutadores en GitHub**. Lo
primero que ven es el repositorio (el README); después, quizás, la app. Por eso:

- La app arranca en **inglés** y se puede cambiar a **español**.
- El repositorio tiene un **README en inglés**, con su versión en español.
- El código, los comentarios, los commits y el `CLAUDE.md` siguen **en español**. Al autor le
  sirve aprender en su idioma, y un reclutador evalúa sobre todo el README, la arquitectura, los
  tests y la demo.

Un sistema de traducciones verificado por TypeScript es, además, un detalle técnico que suma en
el portfolio.

## Objetivos

- Todos los textos visibles (inicio, login, panel, avisos, botones, fechas) en inglés por
  defecto y en español si el usuario lo elige.
- Un selector de idioma visible en todas las pantallas, también antes de iniciar sesión.
- El idioma elegido queda guardado:
  - **En una cookie**, para la interfaz.
  - **En el perfil del usuario**, para lo que Inboxa escribe en su Gmail sin que el usuario esté
    presente (Fases 3 y 4).
- `README.md` en inglés y `README.es.md` en español, enlazados entre sí.
- Corregir de paso el `metadata` del layout, que todavía dice "Create Next App".

## No objetivos

- Más idiomas. La estructura los permite, pero hoy no se agregan.
- Detectar el idioma del navegador. *Decisión mía:* siempre arranca en inglés, porque es lo que
  pidió el autor y hace la demo predecible para el reclutador.
- Traducir el código, los comentarios, los commits, el `CLAUDE.md` o los documentos de diseño.
- URLs por idioma (`/en/…`).
- Traducir los logs del servidor (`console.warn`) y los mensajes internos de error: siguen en
  español, porque los lee el desarrollador, no el usuario.

## Anti-objetivos

- **Un texto sin traducir**, o una clave que falte en un idioma, no puede llegar a producción.
  Lo evita TypeScript en el build.
- Romper el login, la sesión o la conexión con Gmail, que ya funcionan.
- Que las vistas dejen de ser testeables de forma síncrona (regla del `CLAUDE.md`).

## Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| **1. Diccionarios propios tipados + cookie** ✅ | Sin dependencias; el build falla si falta una clave; simple de testear; ~40 textos | Leer la cookie hace dinámicas esas partes (van en `<Suspense>`) |
| 2. `next-intl` + cookie | Estándar conocido, trae de todo | Dependencia nueva; su compatibilidad con Next 16 + `cacheComponents` es reciente; sobra para 40 textos |
| 3. Idioma en la URL | Páginas pregeneradas por idioma | Cambia todas las rutas, el proxy y el `callbackURL` de Google; una app privada no lo necesita |

**Elegido: 1**, por el autor. Si crece mucho, se migra a `next-intl` sin reorganizar las claves.

## Decisiones tomadas

### Diccionarios (`src/lib/idioma/`)

- `type Idioma = "en" | "es"`, `IDIOMA_POR_DEFECTO = "en"`, `IDIOMAS = ["en", "es"]`.
- `textos/en.ts` es la **fuente de verdad**. `textos/es.ts` se declara con
  `satisfies Textos`, donde `Textos` es el tipo de `en`. Si falta o sobra una clave, el build
  falla.
- **Los textos con datos son funciones**, por ejemplo
  `saludo: (nombre: string) => \`Hello, ${nombre}\``. Así TypeScript verifica los parámetros, sin
  interpolar con `{nombre}` a mano.
- **Plurales:** se resuelven en esas funciones, con `Intl.PluralRules` cuando hace falta.
- **Fechas:** `localeDeFechas(idioma)` da `"en-US"` o `"es-AR"`, para usar con
  `Intl.DateTimeFormat`, que ya se usa en el panel.
- Las claves se agrupan por pantalla (`inicio`, `login`, `panel`, `correo`, `selector`). En el
  código, las claves y los nombres de funciones siguen en español, como el resto.
- Este módulo no importa nada de Next ni de React: son datos y funciones puras.

### Elegir el idioma

- **Cookie:** `inboxa-idioma`, duración 1 año, `sameSite: "lax"`. Un valor inválido se ignora.
- **Idioma de la interfaz:** cookie válida → idioma del perfil (si hay sesión) → `"en"`.
  - **Por qué:** si iniciás sesión en otro navegador, la app ya aparece en tu idioma.
- **Perfil:** campo nuevo `Usuario.idioma` (`String @default("en")`), con `additionalFields` en
  Better Auth (`input: false`), igual que `horaEntrada`. Es lo que leerán el worker y el
  clasificador.
- **Selector:** dos enlaces o botones, "English" y "Español", con el actual marcado. Va arriba a
  la derecha, en todas las pantallas.
  - Cambiarlo llama a una Server Action `cambiarIdioma(idioma)`.
  - La acción valida el valor, escribe la cookie y, si hay sesión, actualiza `Usuario.idioma`.
  - Después refresca la página en la que estás.
  - Funciona sin iniciar sesión, porque solo escribe la cookie.
- **Server-only:** `obtenerIdioma()` (lee la cookie y, si hace falta, la sesión) y
  `obtenerTextos()` viven en `src/lib/idioma/servidor.ts`, envueltas en `cache` de React como
  `obtenerSesion`.

### Cookie y perfil se mantienen sincronizados (decisión mía)

Si alguien elige "Español" en `/login` antes de iniciar sesión, al entrar su perfil tiene que
quedar en `"es"`. Si no, la interfaz estaría en español y lo que Inboxa escribe en su Gmail, en
inglés.

- Al iniciar sesión, un hook de Better Auth (en `src/lib/auth/`, el único lugar que lo importa)
  copia la cookie `inboxa-idioma` al perfil, si es válida y distinta.
  - Es el hook `databaseHooks.session.create.after`, o el que la documentación de Better Auth
    1.7 indique para "después de crear la sesión".
  - Va probado en `auth.int.test.ts`.
- Sin cookie, la interfaz usa el perfil. Por eso la interfaz y el perfil solo pueden diferir si
  alguien borra la cookie, y en ese caso gana el perfil, que es lo correcto.

### Lo que se pregenera no sabe el idioma (decisión mía)

Con `cacheComponents`, lo que se genera de antemano (los `fallback` de `<Suspense>`, la parte
estática de cada página y `metadata`) no puede leer la cookie. Por eso:

- **Los `fallback` no llevan palabras:** un esqueleto o un indicador de carga con
  `aria-label` en inglés. Así no aparece un instante de inglés para quien eligió español.
- **`metadata`:** `title: "Inboxa"` (la marca no se traduce) y la descripción en inglés. Esa
  descripción la leen los buscadores y las previsualizaciones de enlaces, no el usuario
  logueado.
- **Todo texto visible de las páginas** (incluido el inicio, que hoy es estático) va dentro de
  `<Suspense>`, en la vista que recibe `textos`.

### Textos sueltos bloqueados por ESLint (decisión mía)

Que TypeScript verifique las claves no impide escribir `"Entrar"` directo en el JSX. Para
cumplir el anti-objetivo:

- Se activa `react/jsx-no-literals` (viene con `eslint-config-next`) en `src/app/**/*.tsx`,
  excluyendo los tests.
- Solo se permiten signos sueltos (`·`, `—`, `…`, `|`).
- Se comprueba que la regla dispara con un caso de prueba.

### Páginas y vistas

- Se mantiene el patrón del `CLAUDE.md`: la página async lee el idioma y la sesión, y le pasa a
  la vista síncrona `textos` (el diccionario) y, donde hay fechas, `idioma`.
- Los tests de las vistas usan el diccionario `en`. Los textos en español que hoy verifican
  pasan a inglés, y se agrega al menos un test por vista con `es`.
- Los componentes de cliente (`boton-google`, `boton-conectar-gmail`, `boton-cerrar-sesion`)
  reciben sus textos por props desde el servidor. No se manda el diccionario entero al
  navegador.
- `<html lang>` tiene que reflejar el idioma (accesibilidad). Cómo hacerlo con
  `cacheComponents` sin volver dinámico todo el layout queda a criterio de quien lo construya,
  mirando la guía de Next en `node_modules/next/dist/docs/`.

### Impacto en la Fase 3 (se aplica al actualizar el plan 3a)

Queda escrito acá para que no se pierda; se implementa en la 3a, no en este PR.

- **Etiquetas en Gmail:**
  - Se nombran en el idioma del perfil (`Inboxa/Action required` o `Inboxa/Requiere acción`).
  - `Carpeta` ya no guarda un `nombre` fijo: el nombre sale de la `clave` y del idioma. En la
    Fase 5 se agrega un nombre personalizado.
  - **Si el usuario cambia de idioma, la corrida siguiente renombra las etiquetas existentes**
    (por `idEnProveedor`) en lugar de crear otras. El contrato `MailConnector` necesita una
    operación para asegurar una carpeta por ID y nombre (crearla, recrearla o renombrarla).
- **"Qué pide" y plazo:** la IA los escribe en el **idioma del perfil del usuario**, no en el del
  mail. *Decisión mía:* así el resumen queda en un solo idioma.
- Los mensajes del botón "Procesar ahora" y del resumen (3b) salen de los diccionarios.

### README

- `README.md` en inglés y `README.es.md` en español, con un enlace arriba para cambiar entre
  ellos.
- Contenido:
  - Qué es Inboxa y qué problema resuelve.
  - Estado por fase.
  - Arquitectura: `MailConnector`, el núcleo independiente del proveedor y las reglas
    verificadas por ESLint.
  - Stack.
  - Decisiones destacadas: privacidad, tokens cifrados, región São Paulo.
  - Cómo correrlo: `.env.example`, comandos.
  - Tests.
- Sin capturas por ahora; se agregan cuando haya UI de la Fase 5.

## Qué queda a criterio de quien lo construya

- El diseño visual del selector, siempre que sea discreto y accesible (`aria-current` en el
  idioma actual).
- La organización interna de los archivos de textos, si se mantiene `en` como fuente de verdad.
- Las traducciones al inglés. Tienen que ser naturales, no literales: "Conectá tu Gmail…" pasa a
  "Connect your Gmail…".

## Partes y orden

Un solo PR (`feat/idiomas`), antes de la Fase 3a:

1. Módulo de idioma.
2. Campo `Usuario.idioma`.
3. Selector y acción.
4. Pasar las páginas y vistas a los diccionarios.
5. `metadata` del layout.
6. READMEs.
7. `CLAUDE.md`: regla "todo texto visible sale de `src/lib/idioma/textos`".
