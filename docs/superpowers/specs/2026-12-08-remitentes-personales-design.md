# Remitentes personales — diseño

## Por qué
La IA no puede saber quién es alguien cercano: en la evaluación, el mail "cv esp y eng" de la pareja
del usuario terminó en `informativo` con confianza baja (un CV de una persona también puede ser un
candidato, o sea, trabajo). El usuario sí lo sabe. Esta funcionalidad le deja decir "estas
direcciones son personales" y que Inboxa lo respete siempre.

## Objetivos
- En el panel, una sección **"Remitentes personales"**: ver la lista, agregar una dirección y quitarla.
- En cada corrida, un mail cuyo remitente está en la lista va a **`personal` con confianza alta**
  (se etiqueta y queda en la bandeja), **salvo que la IA diga `requiere_accion`**, que gana.
- La IA lee igual el mail (enfoque B, elegido por el usuario): se conservan la urgencia y el "qué pide".

## No objetivos
- Reclasificar mails ya procesados cuando se agrega una dirección.
- Reglas por dominio, comodines o importar contactos de Google.
- Botón "marcar como personal" desde el resumen (posible mejora de la Fase 5).

## Enfoques considerados
- A: si el remitente está en la lista, no se llama a la IA y va a `personal`. Gratis, pero un pedido
  urgente de la pareja no aparecería en "Requiere acción" ni tendría "qué pide".
- **B (elegido): la IA clasifica y la lista corrige el resultado.** `requiere_accion` gana; cualquier
  otra respuesta pasa a `personal`, confianza alta. Costo: el de una clasificación normal.
- C: pasarle la lista a la IA como pista en el prompt. Descartado: rompe el caché (las instrucciones
  dejarían de ser iguales para todos) y la IA podría ignorarla.

## Decisiones de construcción (mías)
- **Comparación:** dirección exacta, sin distinguir mayúsculas ni espacios. Se extrae de `Mail.de`
  ("Nombre <dir@x.com>" o "dir@x.com"). Se guarda normalizada (minúsculas, sin espacios).
- **Base:** modelo `RemitentePersonal { id, usuarioId, email, creadoEn }`, `@@unique([usuarioId, email])`,
  borrado en cascada con el usuario. Tope de 200 direcciones por usuario.
- **Dónde vive la lógica:** `src/lib/remitentes/` (almacén con interfaz + versión en memoria + Prisma,
  con la misma batería de contrato, como los otros almacenes). `procesarBandeja` recibe la lista por
  dependencia y aplica la corrección con una función pura `aplicarRemitentesPersonales(clasificacion,
  remitente, lista)`.
- **Validación:** el formulario valida con zod que sea un email; duplicados no dan error (quedan una vez).
  Los mensajes de error y todos los textos, en `en.ts`/`es.ts`.
- **Seguridad:** las Server Actions de agregar/quitar llaman a `verificarSesion()` y solo tocan filas del
  usuario de la sesión.
- **Privacidad:** se guarda la dirección que elige el usuario, nada del mail. Se agrega a `docs/privacidad.md`.
- **Evaluación:** sin cambios (mide solo a la IA).
