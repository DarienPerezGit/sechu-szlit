import { describe, expect, it } from "vitest";
import { buscarCarpetas } from "../components/CommandSearch";
import type { Carpeta } from "./domain";
import { apellidoCaratula, inicialesDe, nombreDe } from "./persona";
import { hrefDe, parseHash } from "./router";
import { codigoTipoAudiencia, esInminente, tonoEstadoCaso, tonoTipoActa } from "./tonos";

const carpeta = (id: string, caratula: string, expediente: string, demandada: string): Carpeta => ({
  id, caratula, expediente, demandada, sectorActualId: 1, estadoCasoId: 1, version: 1, empleadorId: null,
  abogadoResponsableId: "u", createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z",
});

describe("router por hash", () => {
  it("lee sección, carpeta y query", () => {
    expect(parseHash("#/carpetas?sector=seclo").seccion).toBe("carpetas");
    expect(parseHash("#/carpetas?sector=seclo").query.get("sector")).toBe("seclo");
    expect(parseHash("#/carpetas/abc-1").carpetaId).toBe("abc-1");
    expect(parseHash("").seccion).toBe("inicio");
    expect(parseHash("#/cualquiera").seccion).toBe("inicio");
  });
  it("arma hrefs sin parámetros vacíos", () => {
    expect(hrefDe("carpetas", { sector: "seclo", q: undefined })).toBe("#/carpetas?sector=seclo");
    expect(hrefDe("carpetas", {}, "x")).toBe("#/carpetas/x");
  });
});

describe("tonos semánticos", () => {
  it("solo los estados del caso llevan color", () => {
    expect(tonoEstadoCaso("en_tramite")).toBe("tramite");
    expect(tonoEstadoCaso("conciliado")).toBe("conciliado");
    expect(tonoEstadoCaso("desestimado")).toBe("desestimado");
    expect(tonoEstadoCaso("archivado")).toBe("neutral");
    expect(tonoTipoActa("acuerdo")).toBe("conciliado");
    expect(tonoTipoActa("pase_segunda_fecha")).toBe("alerta");
  });
  it("reconoce el tipo de audiencia por su nombre, con o sin tilde", () => {
    expect(codigoTipoAudiencia("Comunicación")).toBe("comunicacion");
    expect(codigoTipoAudiencia("SECLO")).toBe("seclo");
    expect(codigoTipoAudiencia(null)).toBe("consulta");
  });
  it("marca como inminente lo que falta menos de 48 hs", () => {
    const ahora = new Date(2026, 10, 19, 10, 0);
    expect(esInminente("2026-11-20", "09:00:00", ahora)).toBe(true);
    expect(esInminente("2026-11-21", "11:00:00", ahora)).toBe(false);
    expect(esInminente("2026-11-18", "09:00:00", ahora)).toBe(false);
  });
});

describe("persona", () => {
  it("deriva nombre e iniciales del email", () => {
    expect(nombreDe("maria.lopez@x.com")).toBe("Maria Lopez");
    expect(inicialesDe("maria.lopez@x.com")).toBe("ML");
    expect(inicialesDe("admin@sechub.test")).toBe("AD");
    expect(apellidoCaratula("Fernández, Carla c/ Textil Norte S.R.L.")).toBe("Fernández");
  });
});

describe("búsqueda global", () => {
  const lista = [
    carpeta("1", "Fernández, Carla c/ Textil Norte", "SECLO 207733/2026", "Textil Norte S.R.L."),
    carpeta("2", "López, Diego c/ Transportes Ruta 3", "CM 44871/2026", "Transportes Ruta 3 S.A."),
  ];
  it("busca por carátula, expediente o demandada sin importar tildes", () => {
    expect(buscarCarpetas(lista, "fernandez").map((c) => c.id)).toEqual(["1"]);
    expect(buscarCarpetas(lista, "44871").map((c) => c.id)).toEqual(["2"]);
    expect(buscarCarpetas(lista, "ruta 3").map((c) => c.id)).toEqual(["2"]);
    expect(buscarCarpetas(lista, "")).toHaveLength(2);
  });
});
