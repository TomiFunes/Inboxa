[English](README.md) · Español

# Inboxa

**Tu correo leído, ordenado y resumido antes de que empiece tu día.**

Inboxa es un asistente de correo con IA para empresas. Antes de la hora de entrada de cada
persona, lee sus mails nuevos, los ordena en carpetas y escribe un resumen corto de lo que
necesita atención hoy. Diseño previsto (Fase 3): solo mueve los mails que clasificó con confianza
alta; lo dudoso queda en la bandeja de entrada.

> En construcción. Es un proyecto de portfolio hecho paso a paso, con un pull request por
> funcionalidad.

## Estado

| Fase | Qué | Estado |
|---|---|---|
| 0 | Base del proyecto (Next.js, TypeScript, Tailwind, tests, reglas de lint) | ✅ |
| 1 | Base de datos (PostgreSQL en Neon) e inicio de sesión con Google | ✅ |
| 2 | Conector de Gmail: leer, etiquetar y mover mails | ✅ |
| — | Interfaz en inglés y español | ✅ |
| 3 | Clasificación con IA, resumen de la mañana y evaluación de modelos con la API de Claude | ✅ |
| 4 | Proceso programado antes de la hora de entrada | ⏳ |
| 5 | Panel: historial y configuración de carpetas | ⏳ |
| 6 | Varias empresas, Outlook y facturación | ⏳ |

## Arquitectura

El núcleo de la app nunca habla directo con Gmail. Cada proveedor de correo está detrás de una
sola interfaz, `MailConnector`, así que Outlook se puede sumar después sin tocar el núcleo.

```
src/
├── app/                 Páginas (App Router de Next.js): página async + vista síncrona testeable
├── lib/
│   ├── auth/            El único lugar que importa Better Auth (login, sesiones, tokens)
│   ├── correo/          Contrato MailConnector, conector falso en memoria e implementación de Gmail
│   │   └── gmail/       API REST de Gmail con fetch (inyectado en los tests)
│   ├── idioma/          Diccionarios tipados de inglés y español, y el selector de idioma
│   └── db.ts            Cliente de Prisma
└── proxy.ts             Chequeo optimista de la cookie de sesión
```

Estos límites no son solo convenciones: **los verifica ESLint** (`no-restricted-imports` en
`eslint.config.mjs`). Importar código de Gmail fuera de `src/lib/correo/`, o Better Auth fuera
de `src/lib/auth/`, hace fallar el lint.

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
- **Traducciones verificadas por TypeScript.** `en.ts` es la fuente de verdad y `es.ts` tiene
  que cumplir su tipo: si falta una traducción, el build falla. Una regla de ESLint
  (`react/jsx-no-literals`) bloquea el texto suelto escrito directo en el JSX.
- **Tests sin red.** El núcleo se testea con un conector en memoria (`ConectorEnMemoria`); el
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
npm run test:integracion  # contra la base real (necesita .env)
npm run lint              # incluye las reglas de arquitectura
npm run build             # build de producción + verificación de tipos
```

## Evaluación del clasificador

Antes de que Inboxa corra solo cada mañana, el modelo se elige con datos y no a ojo.

```bash
npm run eval:exportar -- --email vos@gmail.com      # tus mails recientes → evals/clasificacion/mails.local.json
# etiquetá cada uno a mano: poné en "carpetaEsperada" la carpeta correcta
npm run eval:clasificacion -- --modelo <id-del-modelo> --precio-entrada <usd/MTok> --precio-cache-leida <usd/MTok> --precio-salida <usd/MTok>
```

- El archivo exportado tiene mails reales: está en el `.gitignore` y nunca sale de tu máquina.
- Empieza **sin etiquetar** a propósito: si trajera la respuesta de la IA, el que etiqueta se anclaría en ella y los
  aciertos saldrían inflados.
- El reporte muestra los **movidos por error** (debían quedar en la bandeja —requiere acción o personales— y salieron con confianza alta; el objetivo
  es 0), la precisión de lo que se movería, los aciertos en total y por carpeta, los dudosos, los tokens y el costo.
- Llama a la API real y cuesta unos centavos por corrida: se corre a mano, nunca en CI.

## Sobre el idioma

La interfaz está en inglés y en español. El código, los comentarios y los commits están en
español a propósito: es el idioma del autor, y el proyecto también es un camino de
aprendizaje.
