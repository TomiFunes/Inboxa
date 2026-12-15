[English](README.md) · Español

# Inboxa

**Tu correo leído, ordenado y resumido antes de que empiece tu día.**

Inboxa es un asistente de correo con IA para empresas. Antes de la hora de entrada de cada
persona, lee sus mails nuevos, los ordena en carpetas y escribe un resumen corto de lo que
necesita atención hoy. Solo mueve los mails que clasificó con confianza alta; lo dudoso queda en
la bandeja de entrada.

> Un proyecto de portfolio, hecho paso a paso con un pull request por funcionalidad. Las fases 0
> a 5 están terminadas y funcionando en producción; la Fase 6 es el próximo paso planeado.

**Probalo sin cuenta:** la [demo](https://inboxa-six.vercel.app/demo) muestra el panel con
datos de ejemplo (Hoy, Historial y Ajustes). No se guarda nada.

## Estado

| Fase | Qué | Estado |
|---|---|---|
| 0 | Base del proyecto (Next.js, TypeScript, Tailwind, tests, reglas de lint) | ✅ |
| 1 | Base de datos (PostgreSQL en Neon) e inicio de sesión con Google | ✅ |
| 2 | Conector de Gmail: leer, etiquetar y mover mails | ✅ |
| — | Interfaz en inglés y español | ✅ |
| 3 | Clasificación con IA, resumen de la mañana y evaluación de modelos con la API de Claude | ✅ |
| 4 | Proceso programado antes de la hora de entrada | ✅ |
| 5a | Rediseño del panel: Hoy (estado de la corrida automática, resúmenes) y Ajustes | ✅ |
| 5b | Historial por mail y configuración de carpetas | ✅ |
| — | Demo pública con datos de ejemplo | ✅ |
| 6 | Varias empresas, Outlook y facturación | Próximos pasos |

**Próximos pasos (Fase 6).** Empresas con un administrador que invita a su equipo, un
`OutlookConnector` detrás de la misma interfaz `MailConnector`, facturación y la verificación de
Google del permiso `gmail.modify` para que cualquiera pueda conectar su Gmail. Además, cosas más
chicas: que el historial de un día no se parta cerca de medianoche, poder volver después de "Ver
más" y proteger los hilos guardados mientras su carpeta estaba apagada.

## Arquitectura

El núcleo de la app nunca habla directo con Gmail. Cada proveedor de correo está detrás de una
sola interfaz, `MailConnector`, así que Outlook se puede sumar después sin tocar el núcleo.

```
src/
├── app/                 Páginas (App Router de Next.js): página async + vista síncrona testeable
├── components/ui/       Componentes de interfaz compartidos al estilo shadcn/ui (cn + cva), escritos a mano
├── lib/
│   ├── auth/            El único lugar que importa Better Auth (login, sesiones, tokens)
│   ├── mail/            Contrato MailConnector, conector falso en memoria e implementación de Gmail
│   │   └── gmail/       API REST de Gmail con fetch (inyectado en los tests)
│   ├── ai/              El único lugar que importa el SDK de Anthropic (el clasificador)
│   ├── processing/      Ordena la bandeja: carpetas, clasificación, mover conversaciones
│   ├── summary/         El mail de resumen y su historial
│   ├── senders/         Direcciones que el usuario marca como personales
│   ├── schedule/        La corrida automática diaria: a quién le toca, reclamar el día, el secreto del cron
│   ├── evaluation/      Lógica de los scripts de evaluación del clasificador
│   ├── i18n/            Diccionarios tipados de inglés y español, y el selector de idioma
│   └── db.ts            Cliente de Prisma
└── proxy.ts             Chequeo optimista de la cookie de sesión
```

Estos límites no son solo convenciones: **los verifica ESLint** (`no-restricted-imports` en
`eslint.config.mjs`). Importar código de Gmail fuera de `src/lib/mail/`, Better Auth fuera
de `src/lib/auth/` o el SDK de Anthropic fuera de `src/lib/ai/` hace fallar el lint.

## Tecnologías

- **Next.js 16** (App Router, Cache Components, Server Actions) + **TypeScript** (estricto)
- **Tailwind CSS 4**
- **PostgreSQL** en Neon + **Prisma 7**
- **Better Auth**: solo inicio de sesión con Google
- **API REST de Gmail**: con `fetch`, sin SDK
- **API de Claude** para clasificar y resumir (Fase 3)
- **Vitest** + Testing Library

## Decisiones destacadas

- **El acceso a Gmail va separado del login.** Iniciar sesión pide solo
  `openid email profile`. El acceso al correo (`gmail.modify`) se pide después, con su propio
  botón. `gmail.modify` puede leer, etiquetar y mover mails, pero no borrarlos
  definitivamente.
- **Los tokens de OAuth se guardan cifrados** en la base (`encryptOAuthTokens`): acceder a la
  base no alcanza para leer el correo de nadie.
- **Servidor y base en la misma región** (São Paulo), para bajar la latencia.
- **Un reloj gratis.** La app corre en Vercel Hobby, cuyo cron propio corre una sola vez por
  día. En su lugar, cron-job.org llama a `/api/cron/run` cada 15 minutos con un secreto. Cada
  usuario corre una vez por día local, 30 minutos antes de su hora de entrada. Una fila única
  `(usuario, fecha)` hace que dos llamadas simultáneas no procesen dos veces.
- **Dos ramas de base.** El proyecto de Neon (São Paulo) tiene una rama `production` para
  Vercel y una `dev` para trabajar en local. Vercel despliega `main` en cada merge, así que una
  migración se aplica en `production` antes de mergear el código que la necesita.
- **Traducciones verificadas por TypeScript.** `en.ts` es la fuente de verdad y `es.ts` tiene
  que cumplir su tipo: si falta una traducción, el build falla. Una regla de ESLint
  (`react/jsx-no-literals`) bloquea el texto suelto escrito directo en el JSX.
- **Una demo que no toca datos.** Google solo deja entrar a los usuarios de prueba de una app
  sin verificar que pide `gmail.modify`, así que `/demo` muestra las vistas reales del panel con
  datos de ejemplo y acciones que no guardan nada. Una regla de ESLint deja la sesión, la base y
  el conector de correo fuera del código de la demo.
- **Tests sin red.** El núcleo se testea con un conector en memoria (`InMemoryConnector`); el
  conector de Gmail, con un `fetch` falso inyectado. Los tests de integración corren contra
  una base real.

## Cómo correrlo

Necesitás Node.js 20.9+ (lo pide Next.js 16), una base PostgreSQL (por ejemplo, un proyecto gratis de Neon) y un
cliente OAuth de Google Cloud.

```bash
npm install
cp .env.example .env      # completá los valores; .env nunca se sube
npm run db:migrate        # crea las tablas
npm run dev               # http://localhost:3000
```

## Tests

```bash
npm test                  # tests unitarios y de componentes
npm run test:integration # contra la base real (necesita .env)
npm run lint              # incluye las reglas de arquitectura
npm run build             # build de producción + verificación de tipos
```

## Evaluación del clasificador

Antes de que Inboxa corra solo cada mañana, el modelo se elige con datos y no a ojo.

```bash
npm run eval:export -- --email vos@gmail.com [--count 50] [--days 30] [--replace]   # tus mails recientes → evals/classification/mails.local.json
# etiquetá cada uno a mano: poné en "expectedFolder" la carpeta correcta
npm run eval:classification -- --model <id-del-modelo> [--language es] --input-price <usd/MTok> --cache-read-price <usd/MTok> --output-price <usd/MTok>
```

- El archivo exportado tiene mails reales: está en el `.gitignore` y nunca sale de tu máquina.
- Empieza **sin etiquetar** a propósito: si trajera la respuesta de la IA, el que etiqueta se anclaría en ella y los
  aciertos saldrían inflados.
- El reporte muestra los **movidos por error** (debían quedar en la bandeja —requiere acción o personales— y salieron con confianza alta; el objetivo
  es 0), la precisión de lo que se movería, los aciertos en total y por carpeta, los dudosos, los tokens y el costo.
- Llama a la API real y cuesta unos centavos por corrida: se corre a mano, nunca en CI.

## Sobre el idioma

La interfaz está en inglés y en español. El código, los comentarios y los commits están en
inglés. Algunas cosas quedan en español a propósito: el prompt del clasificador (solo cambia
después de una evaluación), los nombres de tablas y columnas de la base, y los resúmenes
guardados antes del cambio (ver "Deliberately not English" en `CLAUDE.md`).
