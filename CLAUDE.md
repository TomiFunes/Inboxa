# Inboxa

Asistente de correo con IA para empresas: antes de la hora de entrada de cada usuario,
lee sus mails nuevos, los clasifica en carpetas y genera un resumen.

## Stack
- Next.js (App Router) + TypeScript estricto
- Tailwind CSS + shadcn/ui
- PostgreSQL + Prisma
- API de Claude (clasificación y resúmenes)
- Worker separado para el proceso programado

## Arquitectura (reglas obligatorias)
- Toda lógica de proveedor de correo va dentro de un conector.
  Interfaz común `MailConnector` (listarMailsDesde, moverACarpeta, crearCarpeta);
  implementaciones `GmailConnector` y `OutlookConnector`.
  El núcleo (IA, scheduler, UI) nunca importa nada específico de Gmail u Outlook.
- Los secretos solo se leen desde variables de entorno; nunca se escriben en el código.

## Comandos
(se completan en la Fase 1, al crear el proyecto Next.js)

## Flujo de trabajo
- Una rama por funcionalidad y un PR hacia `main`; nunca se hace commit directo a `main` desde la Fase 1.
- Commits con Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`...).
- Todo cambio lleva tests; correr tests y lint antes de dar algo por terminado.

## Preferencias
- Responder en español y explicar el porqué de cada decisión: el autor está aprendiendo.
