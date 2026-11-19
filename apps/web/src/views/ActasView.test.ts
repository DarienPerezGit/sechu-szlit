import { describe, expect, it } from "vitest";
import type { Carpeta } from "../lib/domain";
import { ordenarParaVincular } from "./ActasView";

const carpeta = (id: string, caratula: string, expediente: string): Carpeta => ({
  id, caratula, expediente, demandada: "Acme", sectorActualId: 1, estadoCasoId: 1, version: 1, empleadorId: null,
  abogadoResponsableId: "u", createdAt: "", updatedAt: "",
});

describe("vincular acta", () => {
  const lista = [
    carpeta("1", "Rodríguez c/ Supermercados", "SECLO 205120/2026"),
    carpeta("2", "Fernández c/ Textil Norte", "SECLO 207733/2026"),
  ];

  it("sugiere primero la carpeta con el mismo expediente, sin importar espacios ni mayúsculas", () => {
    const { lista: orden, sugerida } = ordenarParaVincular(lista, " seclo 207733/2026 ", "");
    expect(sugerida?.id).toBe("2");
    expect(orden.map((c) => c.id)).toEqual(["2", "1"]);
  });

  it("filtra con el buscador y no sugiere si no hay coincidencia", () => {
    expect(ordenarParaVincular(lista, null, "super").lista.map((c) => c.id)).toEqual(["1"]);
    expect(ordenarParaVincular(lista, "OTRO 1/2026", "").sugerida).toBeUndefined();
  });
});
