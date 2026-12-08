import { describe, expect, test } from "vitest";
import { CARPETAS_POR_DEFECTO } from "@/lib/procesamiento/carpetas";
import { instrucciones } from "./instrucciones";

const carpetas = CARPETAS_POR_DEFECTO.map(({ clave, descripcion }) => ({ clave, descripcion }));

describe("instrucciones del clasificador", () => {
  const texto = instrucciones(carpetas, "es");

  test("lista todas las carpetas, incluida personal", () => {
    for (const { clave } of carpetas) expect(texto).toContain(`\`${clave}\``);
  });

  test("verificar el correo o confirmar la cuenta va a requiere_accion con confianza alta", () => {
    expect(texto).toMatch(/verific\w+ (tu|el) correo/i);
    expect(texto).toContain(
      '"Verify your email address" (de un servicio en el que la persona se acaba de registrar) → `requiere_accion`, alta',
    );
  });

  test("explica la diferencia entre notificaciones y newsletters", () => {
    expect(texto).toContain("`notificaciones` avisa algo sobre la cuenta, un pedido o una herramienta de la persona");
    expect(texto).toContain("`newsletters` es el mismo mensaje para muchos");
  });

  test("un pedido urgente de alguien cercano gana requiere_accion sobre personal", () => {
    expect(texto).toContain(
      "Si un mail personal pide algo para hoy o con un plazo cercano, va a `requiere_accion`",
    );
  });

  test("dice que requiere_accion y personal quedan en la bandeja, sin contradecirse", () => {
    expect(texto).not.toContain("única carpeta que queda");
    expect(texto).toContain("Dos carpetas quedan en la bandeja de entrada: `requiere_accion` y `personal`");
    expect(texto).toContain("solo sale de la bandeja si su carpeta no es una de esas dos");
  });

  test("un mail personal que espera respuesta sin urgencia va a personal, no a por_responder", () => {
    expect(texto).toContain("aunque espere una respuesta, va a `personal` y no a `por_responder`");
    expect(texto).toContain('"¿Venís el sábado al asado?" (de un amigo) → `personal`, alta');
  });

  test("un aviso automático sobre algo de la persona es notificaciones, no personal", () => {
    expect(texto).toContain("\`personal\` lo escribe una persona, no un sistema");
    expect(texto).toContain(
      "Un aviso automático es \`notificaciones\` aunque trate de algo de la persona (su pedido, su cuenta, su turno)",
    );
    expect(texto).toContain("respuestas a sus postulaciones de empleo");
    expect(texto).toContain(
      '"Tu turno del martes 16/12 a las 10 h quedó confirmado." (de un sistema de turnos) → \`notificaciones\`, alta',
    );
  });

  test("la descripción de personal no invita a meter avisos automáticos", () => {
    const personal = carpetas.find((c) => c.clave === "personal")!;
    expect(personal.descripcion).toContain("escrito por una persona, no por un sistema");
    expect(personal.descripcion).not.toMatch(/turnos|DNI/);
  });

  test("es idéntico entre llamadas (si no, se rompe el caché)", () => {
    expect(instrucciones(carpetas, "es")).toBe(texto);
  });
});
