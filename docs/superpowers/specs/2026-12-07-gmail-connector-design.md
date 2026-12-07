# Fase 2 — GmailConnector (diseño)

Fecha: 2026-12-07 · Rama: `feat/gmail-connector`

## Intención

Inboxa necesita leer, etiquetar y mover los mails de cada usuario para clasificarlos antes de su
hora de entrada. Esta fase construye el acceso al correo detrás de una interfaz común
(`MailConnector`), con Gmail como primera implementación. Outlook llega en la Fase 6 sin tocar el
núcleo.

El producto se vende a empresas: en producción, Google Workspace con **delegación a nivel de
dominio** autorizada por el admin. Mientras tanto se desarrolla en modo de prueba de Gmail con
una cuenta propia, con OAuth por usuario.

## Objetivos

- Contrato `MailConnector` (`listarMailsDesde`, `moverACarpeta`, `crearCarpeta`) y tipos
  normalizados (`Mail`, `Carpeta`, `ErrorDeConexionCorreo`) en `src/lib/correo/tipos.ts`.
- `GmailConnector` sobre la API REST de Gmail, testeado con `fetch` falso (nunca Google real).
- `ConectorEnMemoria` para testear el núcleo sin correo real.
- Conectar Gmail desde el panel y ver los últimos mails, como prueba de punta a punta.
- Reglas de arquitectura verificadas por ESLint.

## No objetivos

- Clasificación con IA y resúmenes (Fase 3).
- Proceso programado de las 08:59 (Fase 4).
- Delegación a nivel de dominio (cuenta de servicio): se prepara el terreno, no se implementa.
- Outlook (Fase 6).

## Anti-objetivos

- Que el login pida acceso al correo: quien solo inicia sesión no entrega su Gmail.
- Pedir permisos de más (enviar, borrar definitivamente).
- Que el núcleo (IA, scheduler, UI) importe algo específico de Gmail.
- Tokens legibles en la base.

## Decisiones

| Tema | Decisión | Por qué |
|------|----------|---------|
| Cómo se pide el permiso | Login con `openid email profile`; Gmail aparte con `linkSocial` (botón "Conectar Gmail") | Separa identidad de acceso al correo; revocar Gmail no rompe el login |
| Scope | Solo `gmail.modify` (`src/lib/auth/permisos.ts`) | El mínimo que permite leer, etiquetar y sacar de `INBOX`; no envía ni borra definitivamente |
| Tokens | `encryptOAuthTokens: true` (cifrados con `BETTER_AUTH_SECRET`), `accessType: "offline"` para refresh token | Una lectura de la base no expone tokens usables; el proceso nocturno renueva sin el usuario presente |
| Cómo recibe el token el conector | Solo una función `obtenerToken()` (`src/lib/auth/tokens-correo.ts`), con caché en memoria y margen de 60 s | El conector no conoce la base ni Better Auth; para la delegación de dominio solo cambia quién entrega el token |
| Carpetas | Carpeta = etiqueta de Gmail. `moverACarpeta` agrega la etiqueta y quita `INBOX`. `crearCarpeta` es idempotente y compara sin mayúsculas | Así funcionan las etiquetas en Gmail; crear "facturas" si existe "Facturas" da error |
| Errores | 401 y 403 de permiso → `ErrorDeConexionCorreo` (el panel ofrece reconectar). 403 de cuota o API deshabilitada → error común | Reconectar solo sirve cuando el problema es el permiso del usuario |
| Elección de proveedor | `obtenerConectorDeCorreo(usuarioId)` en `src/lib/correo/conector.ts`, único lugar que elige | Sumar Outlook es tocar un solo archivo |
| Lectura de detalle | `format=full` en lotes de 10 en paralelo | Rápido sin superar los límites de uso de la API |

## Enfoques considerados

1. **Pedir `gmail.modify` en el login** — un solo paso, pero cualquiera que inicia sesión entrega su
   correo, y revocarlo rompe el login. Descartado.
2. **Usar la librería `googleapis`** — tipada y completa, pero pesada para tres llamadas y más
   difícil de simular en tests. Descartado a favor de `fetch` inyectable.
3. **Conector sobre REST con `fetch` inyectable y `obtenerToken()`** — elegido: tests sin red,
   dependencia mínima y listo para cambiar el origen del token.

## Restricciones y riesgos conocidos

- **Modo de prueba de Google:** con la app en "Testing", el refresh token vence a los 7 días. El
  proceso fallará una vez por semana con `ErrorDeConexionCorreo` y habrá que reconectar. No es un
  bug; desaparece al publicar la app o al usar delegación de dominio.
- **`gmail.modify` es un scope restringido:** para usuarios externos con OAuth individual, Google
  exige una evaluación de seguridad (CASA). La delegación de dominio autorizada por el admin de
  Workspace evita ese camino, y refuerza la estrategia B2B.

## Pendiente para fases siguientes

- Fase 3: `messages.insert` para dejar el resumen en la bandeja sin permiso de envío (verificar que
  `gmail.modify` alcanza), lo que sumaría un método a `MailConnector`.
- Fase 4: proveedor de token por cuenta de servicio con delegación de dominio.
