import { describe, expect, it } from "vitest";
import { describirEvento, tiempoRelativo } from "../lib/bitacora";
import type { BitacoraEntry, Carpeta } from "../lib/domain";
import { armarFeed, carpetasQuietas } from "./InicioView";

const carpeta = (id: string, updatedAt: string, estadoCasoId = 1): Carpeta => ({
  id, caratula: id, expediente: id, demandada: "Acme", sectorActualId: 1, estadoCasoId, version: 1,
  empleadorId: null, abogadoResponsableId: "u", createdAt: updatedAt, updatedAt,
});
const entrada = (id: string, fecha: string, accion = "Carpeta actualizada", metadata: Record<string, unknown> | null = null): BitacoraEntry => ({
  id, fecha, accionRealizada: accion, metadata, usuarioEmail: "admin@x.com",
});

describe("inicio", () => {
  it("mezcla las bitácoras de varias carpetas, la más nueva primero", () => {
    const feed = armarFeed(
      [carpeta("a", "2026-11-01T00:00:00Z"), carpeta("b", "2026-11-01T00:00:00Z")],
      [[entrada("1", "2026-11-10T10:00:00Z")], [entrada("2", "2026-11-12T10:00:00Z"), entrada("3", "2026-11-01T10:00:00Z")]],
    );
    expect(feed.map((e) => [e.id, e.carpeta.id])).toEqual([
      ["2", "b"],
      ["1", "a"],
      ["3", "b"],
    ]);
  });

  it("marca como quietas las carpetas en trámite sin cambios hace más de 15 días", () => {
    const hoy = new Date(2026, 10, 19);
    const quietas = carpetasQuietas(
      [carpeta("vieja", "2026-10-20T00:00:00Z"), carpeta("nueva", "2026-11-15T00:00:00Z"), carpeta("cerrada", "2026-10-01T00:00:00Z", 2)],
      1,
      15,
      hoy,
    );
    expect(quietas.map((c) => c.id)).toEqual(["vieja"]);
  });
});

describe("bitácora legible", () => {
  it("traduce las acciones a frases", () => {
    expect(describirEvento(entrada("1", "", "acta_vinculada", { tipo_acta: "acuerdo", estado_anterior: "en_tramite", estado_nuevo: "conciliado" }))).toEqual({
      accion: "vinculó un acta de acuerdo",
      detalle: "la carpeta pasó a Conciliado",
      tipo: "acta",
    });
    expect(describirEvento(entrada("2", "", "Carpeta actualizada", { fieldsUpdated: ["sectorActualId"] })).accion).toBe("movió de sector");
    expect(describirEvento(entrada("3", "", "Carpeta creada manualmente")).tipo).toBe("alta");
  });
  it("muestra el tiempo relativo", () => {
    const ahora = new Date("2026-11-19T12:00:00Z");
    expect(tiempoRelativo("2026-11-19T11:55:00Z", ahora)).toBe("hace 5 min");
    expect(tiempoRelativo("2026-11-18T11:00:00Z", ahora)).toBe("ayer");
  });
});
