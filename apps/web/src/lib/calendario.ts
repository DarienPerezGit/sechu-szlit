import type { Audiencia } from "./domain";
import { toYmd } from "./format";

/*
 * Cálculos del calendario: rangos por vista, navegación y ubicación de eventos en la grilla horaria.
 */

export type VistaCal = "agenda" | "dia" | "semana" | "mes";

export const HORA_INICIO = 8;
export const HORA_FIN = 18;
/** Alto de una hora en la grilla, en px. */
export const ALTO_HORA = 56;
/** Las audiencias no tienen hora de fin: se dibujan de una hora. */
export const DURACION_MIN = 60;

const dia = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function inicioSemana(d: Date): Date {
  return dia(d, -((d.getDay() + 6) % 7));
}

/** Primer lunes de la grilla mensual de 6 semanas. */
export function inicioGrillaMes(d: Date): Date {
  return inicioSemana(new Date(d.getFullYear(), d.getMonth(), 1));
}

export interface Rango {
  desde: string;
  hasta: string;
  dias: Date[];
}

/** Días que muestra cada vista. Semana: lunes a viernes. Agenda: el mes del cursor. */
export function rangoVista(vista: VistaCal, cursor: Date): Rango {
  let dias: Date[];
  if (vista === "dia") dias = [new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate())];
  else if (vista === "semana") {
    const lunes = inicioSemana(cursor);
    dias = Array.from({ length: 5 }, (_, i) => dia(lunes, i));
  } else if (vista === "mes") {
    const ini = inicioGrillaMes(cursor);
    dias = Array.from({ length: 42 }, (_, i) => dia(ini, i));
  } else {
    const primero = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const ultimo = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    dias = Array.from({ length: ultimo.getDate() }, (_, i) => dia(primero, i));
  }
  return { desde: toYmd(dias[0]), hasta: toYmd(dias[dias.length - 1]), dias };
}

/** Avanza o retrocede una unidad de la vista (día, semana o mes). */
export function moverCursor(vista: VistaCal, cursor: Date, delta: number): Date {
  if (vista === "dia") {
    let d = dia(cursor, delta);
    // Saltea el fin de semana: la agenda del estudio es de lunes a viernes.
    while (d.getDay() === 0 || d.getDay() === 6) d = dia(d, delta);
    return d;
  }
  if (vista === "semana") return dia(cursor, 7 * delta);
  return new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1);
}

/** Posición vertical de una hora "HH:MM" dentro de la grilla (recortada a 8–18 hs). */
export function topDeHora(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  const minutos = Math.min(Math.max((h - HORA_INICIO) * 60 + (m || 0), 0), (HORA_FIN - HORA_INICIO) * 60 - DURACION_MIN / 2);
  return (minutos / 60) * ALTO_HORA;
}

export interface EventoUbicado {
  audiencia: Audiencia;
  top: number;
  alto: number;
  /** Carril y cantidad de carriles del grupo que se superpone. */
  carril: number;
  carriles: number;
}

/** Reparte en carriles las audiencias de un día que se superponen. */
export function ubicarEventos(audiencias: Audiencia[]): EventoUbicado[] {
  const orden = [...audiencias].sort((a, b) => a.hora.localeCompare(b.hora));
  const alto = (DURACION_MIN / 60) * ALTO_HORA;
  const out: EventoUbicado[] = [];
  let grupo: EventoUbicado[] = [];
  let finGrupo = -1;
  const cerrar = () => {
    const n = Math.max(...grupo.map((e) => e.carril)) + 1;
    grupo.forEach((e) => (e.carriles = n));
    grupo = [];
  };
  for (const a of orden) {
    const top = topDeHora(a.hora);
    if (grupo.length && top >= finGrupo) cerrar();
    const ocupados = new Set(grupo.filter((e) => e.top + e.alto > top).map((e) => e.carril));
    let carril = 0;
    while (ocupados.has(carril)) carril += 1;
    const ev = { audiencia: a, top, alto, carril, carriles: 1 };
    grupo.push(ev);
    out.push(ev);
    finGrupo = Math.max(finGrupo, top + alto);
  }
  if (grupo.length) cerrar();
  return out;
}

export function agruparPorDia(audiencias: Audiencia[]): Map<string, Audiencia[]> {
  const mapa = new Map<string, Audiencia[]>();
  for (const a of audiencias) {
    const lista = mapa.get(a.fecha) ?? [];
    lista.push(a);
    mapa.set(a.fecha, lista);
  }
  for (const lista of mapa.values()) lista.sort((a, b) => a.hora.localeCompare(b.hora));
  return mapa;
}

const MES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "16 – 20 nov 2026", "28 nov – 2 dic 2026" o "1 – 30 nov 2026". */
export function etiquetaRango(dias: Date[]): string {
  const a = dias[0];
  const b = dias[dias.length - 1];
  if (dias.length === 1) return `${a.getDate()} ${MES_CORTO[a.getMonth()]} ${a.getFullYear()}`;
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.getDate()} ${MES_CORTO[a.getMonth()]} ${a.getFullYear()}`;
  if (a.getFullYear() === b.getFullYear())
    return `${a.getDate()} ${MES_CORTO[a.getMonth()]} – ${b.getDate()} ${MES_CORTO[b.getMonth()]} ${b.getFullYear()}`;
  return `${a.getDate()} ${MES_CORTO[a.getMonth()]} ${a.getFullYear()} – ${b.getDate()} ${MES_CORTO[b.getMonth()]} ${b.getFullYear()}`;
}

export const mesCorto = (d: Date) => MES_CORTO[d.getMonth()];
