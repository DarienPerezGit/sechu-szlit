import { describe, expect, it } from "vitest";
import {
  FILTROS_VACIOS,
  contarFiltros,
  contarPorEstado,
  filtrar,
  filtrarSinEstado,
  finDeSemana,
  ordenar,
  paginar,
  proximaAudienciaPorCarpeta,
  rangoPaginas,
  vistasDisponibles,
} from "./carpetas-lista";
import type { Audiencia, Carpeta } from "./domain";

const HOY = new Date(2026, 10, 19); // jueves 19/11/2026

const carpeta = (id: string, over: Partial<Carpeta> = {}): Carpeta => ({
  id, caratula: `Carpeta ${id}`, expediente: `EXP ${id}`, demandada: "Acme", sectorActualId: 1, estadoCasoId: 1,
  version: 1, empleadorId: null, abogadoResponsableId: "yo", createdAt: "2026-10-01T00:00:00Z",
  updatedAt: "2026-11-01T00:00:00Z", ...over,
});
const audiencia = (carpetaId: string | null, fecha: string, over: Partial<Audiencia> = {}): Audiencia => ({
  id: `${carpetaId}-${fecha}`, carpetaId, abogadoId: "yo", fecha, hora: "10:00:00", estado: "pendiente",
  tipoAudienciaId: 1, linkReunion: null, notasInternas: null, abogadoEmail: null, tipoNombre: null, tipoColor: null, ...over,
});

describe("vistas guardadas por perfil", () => {
  it("el abogado no tiene selector; el asistente no tiene Mis carpetas", () => {
    expect(vistasDisponibles("abogado")).toEqual([]);
    expect(vistasDisponibles("asistente")).toEqual(["todas", "semana"]);
    expect(vistasDisponibles("titular")).toEqual(["todas", "mias", "semana"]);
  });
});

describe("próxima audiencia", () => {
  it("toma la pendiente más cercana desde hoy e ignora realizadas, pasadas y sin carpeta", () => {
    const mapa = proximaAudienciaPorCarpeta(
      [
        audiencia("a", "2026-11-25"),
        audiencia("a", "2026-11-20"),
        audiencia("a", "2026-11-18"),
        audiencia("b", "2026-11-21", { estado: "realizada" }),
        audiencia(null, "2026-11-20"),
      ],
      HOY,
    );
    expect(mapa.get("a")?.fecha).toBe("2026-11-20");
    expect(mapa.has("b")).toBe(false);
    expect(mapa.size).toBe(1);
  });
});

describe("filtros", () => {
  const carpetas = [
    carpeta("1", { abogadoResponsableId: "yo", sectorActualId: 1, estadoCasoId: 1 }),
    carpeta("2", { abogadoResponsableId: "otro", sectorActualId: 2, estadoCasoId: 2 }),
    carpeta("3", { abogadoResponsableId: "otro", sectorActualId: 2, estadoCasoId: 1 }),
  ];
  const proximas = proximaAudienciaPorCarpeta([audiencia("1", "2026-11-20"), audiencia("2", "2026-12-10")], HOY);

  it("Mis carpetas y Con audiencia esta semana", () => {
    expect(filtrar(carpetas, { ...FILTROS_VACIOS, vista: "mias" }, proximas, "yo", HOY).map((c) => c.id)).toEqual(["1"]);
    expect(finDeSemana(HOY)).toBe("2026-11-22");
    expect(filtrar(carpetas, { ...FILTROS_VACIOS, vista: "semana" }, proximas, "yo", HOY).map((c) => c.id)).toEqual(["1"]);
  });

  it("responsable, sector y audiencia antes de", () => {
    expect(filtrar(carpetas, { ...FILTROS_VACIOS, responsableId: "otro" }, proximas, "yo", HOY)).toHaveLength(2);
    expect(filtrar(carpetas, { ...FILTROS_VACIOS, sectorId: 2 }, proximas, "yo", HOY)).toHaveLength(2);
    expect(
      filtrar(carpetas, { ...FILTROS_VACIOS, audienciaAntesDe: "2026-12-31" }, proximas, "yo", HOY).map((c) => c.id),
    ).toEqual(["1", "2"]);
  });

  it("las pestañas de estado cuentan sobre el resto de los filtros", () => {
    const base = filtrarSinEstado(carpetas, { ...FILTROS_VACIOS, sectorId: 2, estadoId: 1 }, proximas, "yo", HOY);
    expect(base).toHaveLength(2);
    expect(contarPorEstado(base).get(1)).toBe(1);
    expect(filtrar(carpetas, { ...FILTROS_VACIOS, sectorId: 2, estadoId: 1 }, proximas, "yo", HOY).map((c) => c.id)).toEqual(["3"]);
  });

  it("cuenta solo los filtros del popover", () => {
    expect(contarFiltros({ ...FILTROS_VACIOS, estadoId: 1, vista: "mias" })).toBe(0);
    expect(contarFiltros({ ...FILTROS_VACIOS, sectorId: 2, audienciaAntesDe: "2026-12-01" })).toBe(2);
  });
});

describe("orden y paginación", () => {
  it("ordena por última modificación por defecto y por próxima audiencia", () => {
    const a = carpeta("a", { updatedAt: "2026-11-02T00:00:00Z" });
    const b = carpeta("b", { updatedAt: "2026-11-05T00:00:00Z" });
    const c = carpeta("c", { updatedAt: "2026-11-01T00:00:00Z" });
    const proximas = proximaAudienciaPorCarpeta([audiencia("c", "2026-11-20"), audiencia("a", "2026-11-30")], HOY);
    expect(ordenar([a, b, c], "modificacion", proximas).map((x) => x.id)).toEqual(["b", "a", "c"]);
    expect(ordenar([a, b, c], "audiencia", proximas).map((x) => x.id)).toEqual(["c", "a", "b"]);
  });

  it("pagina y arma el rango con saltos", () => {
    const items = Array.from({ length: 45 }, (_, i) => i);
    expect(paginar(items, 3).items).toEqual([40, 41, 42, 43, 44]);
    expect(paginar(items, 9).pagina).toBe(3);
    expect(rangoPaginas(1, 3)).toEqual([1, 2, 3]);
    expect(rangoPaginas(5, 10)).toEqual([1, 2, "…", 4, 5, 6, "…", 9, 10]);
  });
});
