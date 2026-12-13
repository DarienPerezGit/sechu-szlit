import { describe, expect, it } from "vitest";
import type { Carpeta, Sector } from "./domain";
import { agruparPorColumna, columnasTablero, destinoValido } from "./tablero";

const sector = (id: number, codigo: string, nombre: string, vertical = false): Sector => ({
  id, codigo, nombre, esVertical: vertical, ordenPipeline: vertical ? null : id,
});
const SECTORES = [
  sector(3, "redaccion", "Redacción"),
  sector(1, "comunicaciones", "Comunicaciones"),
  sector(5, "accidentes", "Accidentes", true),
  sector(2, "seclo", "SECLO"),
  sector(4, "procesal", "Procesal"),
];
const carpeta = (id: string, sectorActualId: number) => ({ id, sectorActualId }) as Carpeta;

describe("tablero por sector", () => {
  it("ordena el pipeline y agrupa los verticales al final", () => {
    const cols = columnasTablero(SECTORES);
    expect(cols.map((c) => c.clave)).toEqual(["comunicaciones", "seclo", "redaccion", "procesal", "verticales"]);
    expect(cols[4].sectorId).toBeNull();
  });

  it("agrupa cada carpeta en su columna", () => {
    const cols = columnasTablero(SECTORES);
    const grupos = agruparPorColumna([carpeta("a", 2), carpeta("b", 5), carpeta("c", 2)], cols);
    expect(grupos.get("seclo")?.map((c) => c.id)).toEqual(["a", "c"]);
    expect(grupos.get("verticales")?.map((c) => c.id)).toEqual(["b"]);
  });

  it("solo se suelta en otra columna del pipeline", () => {
    const cols = columnasTablero(SECTORES);
    expect(destinoValido(carpeta("a", 2), cols[2])).toBe(true);
    expect(destinoValido(carpeta("a", 2), cols[1])).toBe(false);
    expect(destinoValido(carpeta("a", 2), cols[4])).toBe(false);
  });
});
