import { describe, expect, it } from "vitest";
import type { Audiencia } from "./domain";
import { ALTO_HORA, etiquetaRango, inicioSemana, moverCursor, rangoVista, topDeHora, ubicarEventos } from "./calendario";

const aud = (id: string, hora: string): Audiencia => ({
  id, carpetaId: null, abogadoId: "u", fecha: "2026-11-19", hora, estado: "pendiente", tipoAudienciaId: 1,
  linkReunion: null, notasInternas: null, abogadoEmail: null, tipoNombre: null, tipoColor: null,
});

const JUEVES = new Date(2026, 10, 19);

describe("rangos del calendario", () => {
  it("la semana va de lunes a viernes", () => {
    expect(inicioSemana(JUEVES).getDate()).toBe(16);
    const r = rangoVista("semana", JUEVES);
    expect([r.desde, r.hasta]).toEqual(["2026-11-16", "2026-11-20"]);
    expect(r.dias).toHaveLength(5);
  });
  it("el mes es una grilla de 6 semanas y entra en el límite de 62 días de la API", () => {
    const r = rangoVista("mes", JUEVES);
    expect(r.dias).toHaveLength(42);
    expect(r.desde).toBe("2026-10-26");
  });
  it("el día salta el fin de semana", () => {
    const viernes = new Date(2026, 10, 20);
    expect(moverCursor("dia", viernes, 1).getDate()).toBe(23);
    expect(moverCursor("dia", new Date(2026, 10, 23), -1).getDate()).toBe(20);
  });
  it("etiqueta el rango", () => {
    expect(etiquetaRango(rangoVista("semana", JUEVES).dias)).toBe("16 – 20 nov 2026");
    expect(etiquetaRango(rangoVista("semana", new Date(2026, 11, 2)).dias)).toBe("30 nov – 4 dic 2026");
  });
});

describe("ubicación de eventos", () => {
  it("convierte la hora en posición dentro de 8 a 18 hs", () => {
    expect(topDeHora("08:00:00")).toBe(0);
    expect(topDeHora("10:30:00")).toBe(2.5 * ALTO_HORA);
    expect(topDeHora("07:00:00")).toBe(0);
  });
  it("reparte en carriles las audiencias que se superponen", () => {
    const ev = ubicarEventos([aud("a", "10:00:00"), aud("b", "10:30:00"), aud("c", "14:00:00")]);
    const por = Object.fromEntries(ev.map((e) => [e.audiencia.id, e]));
    expect([por.a.carril, por.b.carril]).toEqual([0, 1]);
    expect(por.a.carriles).toBe(2);
    expect(por.c.carriles).toBe(1);
  });
});
