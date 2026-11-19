import type { Carpeta, Sector } from "./domain";
import { SECTORES_PIPELINE } from "./tonos";

/*
 * Tablero por sector: las cuatro columnas del pipeline en orden y, al final,
 * una columna "Verticales" que agrupa Accidentes y Mediaciones civiles.
 */

export interface Columna {
  /** Código del sector, o "verticales" para la columna agrupada. */
  clave: string;
  titulo: string;
  /** Sector destino al soltar; null = la columna no recibe carpetas (verticales). */
  sectorId: number | null;
  sectores: number[];
}

export function columnasTablero(sectores: Sector[]): Columna[] {
  const pipeline = SECTORES_PIPELINE.map((codigo) => sectores.find((s) => s.codigo === codigo)).filter(
    (s): s is Sector => Boolean(s),
  );
  const verticales = sectores.filter((s) => !pipeline.includes(s));
  const cols: Columna[] = pipeline.map((s) => ({ clave: s.codigo, titulo: s.nombre, sectorId: s.id, sectores: [s.id] }));
  if (verticales.length) {
    cols.push({ clave: "verticales", titulo: "Verticales", sectorId: null, sectores: verticales.map((s) => s.id) });
  }
  return cols;
}

export function agruparPorColumna(carpetas: Carpeta[], columnas: Columna[]): Map<string, Carpeta[]> {
  const mapa = new Map(columnas.map((c) => [c.clave, [] as Carpeta[]]));
  for (const carpeta of carpetas) {
    const col = columnas.find((c) => c.sectores.includes(carpeta.sectorActualId));
    if (col) mapa.get(col.clave)!.push(carpeta);
  }
  return mapa;
}

/** Soltar en otra columna del pipeline cambia el sector; en la misma o en Verticales no hace nada. */
export function destinoValido(carpeta: Pick<Carpeta, "sectorActualId">, columna: Columna): boolean {
  return columna.sectorId !== null && columna.sectorId !== carpeta.sectorActualId;
}
