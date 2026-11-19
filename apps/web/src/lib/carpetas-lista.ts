import type { Audiencia, Carpeta, Perfil } from "./domain";
import { toYmd } from "./format";

/*
 * Lógica pura de la lista de carpetas: vistas guardadas, filtros, orden y paginación.
 * Vive fuera de los componentes para poder probarla.
 */

export type VistaGuardada = "todas" | "mias" | "semana";
export type Orden = "modificacion" | "audiencia" | "caratula" | "alta";

export interface Filtros {
  estadoId: number | null;
  vista: VistaGuardada;
  responsableId: string | null;
  sectorId: number | null;
  /** "YYYY-MM-DD": próxima audiencia antes de esa fecha (inclusive). */
  audienciaAntesDe: string | null;
}

export const FILTROS_VACIOS: Filtros = {
  estadoId: null,
  vista: "todas",
  responsableId: null,
  sectorId: null,
  audienciaAntesDe: null,
};

/** Qué vistas guardadas tiene cada perfil. El abogado solo ve sus carpetas: no hay selector. */
export function vistasDisponibles(perfil: Perfil | null): VistaGuardada[] {
  if (perfil === "titular") return ["todas", "mias", "semana"];
  if (perfil === "asistente") return ["todas", "semana"];
  return [];
}

export const ETIQUETA_VISTA: Record<VistaGuardada, string> = {
  todas: "Todas",
  mias: "Mis carpetas",
  semana: "Con audiencia esta semana",
};

/** Próxima audiencia pendiente (desde hoy) por carpeta. */
export function proximaAudienciaPorCarpeta(audiencias: Audiencia[], hoy: Date = new Date()): Map<string, Audiencia> {
  const desde = toYmd(hoy);
  const ordenadas = audiencias
    .filter((a) => a.carpetaId && a.estado === "pendiente" && a.fecha >= desde)
    .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const mapa = new Map<string, Audiencia>();
  for (const a of ordenadas) if (!mapa.has(a.carpetaId!)) mapa.set(a.carpetaId!, a);
  return mapa;
}

/** Fin de la semana en curso (domingo), como "YYYY-MM-DD". */
export function finDeSemana(hoy: Date = new Date()): string {
  const dias = (7 - hoy.getDay()) % 7;
  return toYmd(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + dias));
}

/** Aplica todos los filtros menos el de estado (las pestañas de estado cuentan sobre este resultado). */
export function filtrarSinEstado(
  carpetas: Carpeta[],
  filtros: Filtros,
  proximas: Map<string, Audiencia>,
  userId: string,
  hoy: Date = new Date(),
): Carpeta[] {
  const fin = finDeSemana(hoy);
  return carpetas.filter((c) => {
    const prox = proximas.get(c.id);
    if (filtros.vista === "mias" && c.abogadoResponsableId !== userId) return false;
    if (filtros.vista === "semana" && !(prox && prox.fecha <= fin)) return false;
    if (filtros.responsableId && c.abogadoResponsableId !== filtros.responsableId) return false;
    if (filtros.sectorId && c.sectorActualId !== filtros.sectorId) return false;
    if (filtros.audienciaAntesDe && !(prox && prox.fecha <= filtros.audienciaAntesDe)) return false;
    return true;
  });
}

export function filtrar(
  carpetas: Carpeta[],
  filtros: Filtros,
  proximas: Map<string, Audiencia>,
  userId: string,
  hoy: Date = new Date(),
): Carpeta[] {
  return filtrarSinEstado(carpetas, filtros, proximas, userId, hoy).filter(
    (c) => !filtros.estadoId || c.estadoCasoId === filtros.estadoId,
  );
}

export function contarPorEstado(carpetas: Carpeta[]): Map<number, number> {
  const mapa = new Map<number, number>();
  for (const c of carpetas) mapa.set(c.estadoCasoId, (mapa.get(c.estadoCasoId) ?? 0) + 1);
  return mapa;
}

export const ETIQUETA_ORDEN: Record<Orden, string> = {
  modificacion: "Última modificación",
  audiencia: "Próxima audiencia",
  caratula: "Carátula (A–Z)",
  alta: "Fecha de alta",
};

export function ordenar(carpetas: Carpeta[], orden: Orden, proximas: Map<string, Audiencia>): Carpeta[] {
  const lista = [...carpetas];
  switch (orden) {
    case "audiencia": {
      // Las que tienen audiencia primero, la más cercana arriba.
      const clave = (c: Carpeta) => {
        const a = proximas.get(c.id);
        return a ? a.fecha + a.hora : "9999";
      };
      return lista.sort((a, b) => clave(a).localeCompare(clave(b)));
    }
    case "caratula":
      return lista.sort((a, b) => a.caratula.localeCompare(b.caratula, "es"));
    case "alta":
      return lista.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    default:
      return lista.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

/** Cuántos filtros del popover están activos (las pestañas no cuentan). */
export function contarFiltros(f: Filtros): number {
  return [f.responsableId, f.sectorId, f.audienciaAntesDe].filter(Boolean).length;
}

export const POR_PAGINA = 20;

export function paginar<T>(items: T[], pagina: number, porPagina = POR_PAGINA): { items: T[]; paginas: number; pagina: number } {
  const paginas = Math.max(1, Math.ceil(items.length / porPagina));
  const actual = Math.min(Math.max(1, pagina), paginas);
  return { items: items.slice((actual - 1) * porPagina, actual * porPagina), paginas, pagina: actual };
}

/** Números de página a mostrar, con "…" para los saltos: [1, 2, 3, "…", 9, 10]. */
export function rangoPaginas(actual: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, 2, total - 1, total, actual - 1, actual, actual + 1]);
  const nums = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}
