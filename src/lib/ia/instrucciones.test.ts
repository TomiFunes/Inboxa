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

  test("es idéntico entre llamadas (si no, se rompe el caché)", () => {
    expect(instrucciones(carpetas, "es")).toBe(texto);
  });
});
