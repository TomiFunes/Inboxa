# Carpeta "Personal" y ajuste del prompt — diseño corto

## Por qué
La primera evaluación (PR #9) mostró dos huecos del prompt:
- "Verify your email address" terminó en `notificaciones` (Haiku con confianza alta: lo habría
  escondido). El usuario decidió que esos mails van **siempre** a `requiere_accion`, confianza alta.
- La mayoría de los errores restantes son `notificaciones` ↔ `newsletters`.

Además, el usuario quiere distinguir los mails **personales dirigidos a él** (ej.: su pareja le manda
CVs, mails con datos o documentos personales) del resto del correo de trabajo.

## Objetivos
- Nueva carpeta `personal` ("Personal" en en y es): se **etiqueta y queda en la bandeja** (`quedaEnBandeja: true`).
- Si un mail personal pide algo con urgencia o plazo cercano, gana `requiere_accion`.
- Prompt: ejemplo y regla de "verificá tu correo / confirmá tu cuenta" → `requiere_accion`, alta.
- Prompt: criterio claro entre `notificaciones` (aviso automático sobre algo TUYO: tu cuenta, tu
  pedido, tus herramientas) y `newsletters` (el mismo mensaje para muchos, para informar o vender).
- Evaluación: "movidos por error" cuenta cualquier mail cuya carpeta esperada se queda en la bandeja
  (`requiere_accion` y ahora `personal`) y que el modelo habría sacado de ella.

## No objetivos
- Carpetas configurables por el usuario (Fase 5).
- Sección propia de "Personal" en el resumen: con confianza alta cuenta en "Lo que se ordenó solo",
  como las demás; si no, va a "Dudosos".

## Enfoques considerados
- **A (elegido por el usuario): etiquetar y dejar en la bandeja.** Un mail de alguien cercano nunca
  queda escondido por un error de la IA.
- B: mover a la carpeta Personal. Bandeja solo con trabajo, pero un error esconde un mail importante.

## Decisiones de construcción (mías)
- `orden: 7`, al final de la lista: `asegurarCarpetas` hace upsert con `update: {}`, así que reordenar
  no cambiaría el orden de las carpetas ya creadas. Las cuentas existentes reciben la carpeta y la
  etiqueta `Inboxa/Personal` solas en la próxima corrida; no hace falta migración.
- No se toca `decidirAccion`: `quedaEnBandeja: true` ya hace que se marque y no se mueva.
- Los mails ya etiquetados en `evals/clasificacion/mails.local.json` que sean personales hay que
  reetiquetarlos a mano antes de volver a evaluar (lo hace el usuario).
