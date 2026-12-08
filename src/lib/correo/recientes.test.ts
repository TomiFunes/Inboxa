import { describe, expect, test } from "vitest";
import { ConectorEnMemoria } from "./en-memoria";
import { mailsDeLasUltimas24Horas } from "./recientes";
import { ErrorDeConexionCorreo, type Mail, type MailConnector } from "./tipos";

const mail = (id: string, fecha: string): Mail => ({
  id,
  hiloId: id,
  de: "ana@empresa.com",
  asunto: id,
  fecha: new Date(fecha),
  extracto: "",
  cuerpoTexto: "",
  carpetas: ["INBOX"],
  enlace: `https://correo.test/${id}`,
});

const ahora = new Date("2026-12-07T12:00:00Z");

describe("mailsDeLasUltimas24Horas", () => {
  test("trae solo lo del último día, respetando el límite", async () => {
    const conector = new ConectorEnMemoria([
      mail("hace-2-dias", "2026-12-05T12:00:00Z"),
      mail("ayer-tarde", "2026-12-06T18:00:00Z"),
      mail("hoy", "2026-12-07T09:00:00Z"),
      mail("hoy-temprano", "2026-12-07T07:00:00Z"),
    ]);

    const resultado = await mailsDeLasUltimas24Horas(conector, { ahora, limite: 2 });

    expect(resultado).toEqual({
      estado: "ok",
      mails: [expect.objectContaining({ id: "hoy" }), expect.objectContaining({ id: "hoy-temprano" })],
    });
  });

  test("si el proveedor rechaza el acceso, pide reconectar", async () => {
    const roto: MailConnector = {
      listarMailsDesde: async () => {
        throw new ErrorDeConexionCorreo("revocado");
      },
      moverConversacionACarpeta: async () => {},
      marcarConversacionConCarpeta: async () => {},
      asegurarCarpeta: async () => ({ id: "x", nombre: "x" }),
      insertarEnBandeja: async () => "x",
    };
    expect(await mailsDeLasUltimas24Horas(roto, { ahora })).toEqual({
      estado: "reconectar",
    });
  });

  test("otros errores no se esconden", async () => {
    const caido: MailConnector = {
      listarMailsDesde: async () => {
        throw new Error("Gmail respondió 500");
      },
      moverConversacionACarpeta: async () => {},
      marcarConversacionConCarpeta: async () => {},
      asegurarCarpeta: async () => ({ id: "x", nombre: "x" }),
      insertarEnBandeja: async () => "x",
    };
    await expect(mailsDeLasUltimas24Horas(caido, { ahora })).rejects.toThrow(/500/);
  });
});
