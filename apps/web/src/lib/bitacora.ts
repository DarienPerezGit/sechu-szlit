import type { BitacoraEntry } from "./domain";

/*
 * Traducción de la bitácora inmutable a frases legibles para el feed y el historial.
 * Las acciones vienen de la API (acta-linking.ts, routes/carpetas.ts y routes/audiencias.ts).
 */

export type TipoEvento = "acta" | "audiencia" | "carpeta" | "alta";

export const ETIQUETA_EVENTO: Record<TipoEvento, string> = {
  acta: "Acta",
  audiencia: "Audiencia",
  carpeta: "Carpeta",
  alta: "Alta",
};

/** Resultado del acta tal como lo nombra el estudio. */
export const ETIQUETA_TIPO_ACTA: Record<string, string> = {
  acuerdo: "Acuerdo",
  pase_segunda_fecha: "Nueva fecha",
  audiencia_conciliatoria: "Sin acuerdo",
  desistimiento: "Desistimiento",
};

const ESTADO_CASO: Record<string, string> = {
  en_tramite: "En trámite",
  conciliado: "Conciliado",
  desestimado: "Desestimado",
  archivado: "Archivado",
};

const CAMPOS: Record<string, string> = {
  estadoCasoId: "cambió el estado",
  sectorActualId: "movió de sector",
  abogadoResponsableId: "reasignó el responsable",
  caratula: "editó la carátula",
  expediente: "editó el expediente",
  demandada: "editó la demandada",
};

export interface EventoLegible {
  /** Frase en tercera persona, sin sujeto: "vinculó un acta de acuerdo". */
  accion: string;
  /** Detalle opcional: "la carpeta pasó a Conciliado". */
  detalle: string | null;
  tipo: TipoEvento;
}

const texto = (v: unknown) => (typeof v === "string" ? v : null);

export function describirEvento(entry: Pick<BitacoraEntry, "accionRealizada" | "metadata">): EventoLegible {
  const m = entry.metadata ?? {};
  switch (entry.accionRealizada) {
    case "acta_vinculada": {
      const tipo = texto(m.tipo_acta);
      const nuevo = texto(m.estado_nuevo);
      const anterior = texto(m.estado_anterior);
      return {
        accion: tipo ? `vinculó un acta de ${(ETIQUETA_TIPO_ACTA[tipo] ?? tipo).toLowerCase()}` : "vinculó un acta",
        detalle: nuevo && nuevo !== anterior ? `la carpeta pasó a ${ESTADO_CASO[nuevo] ?? nuevo}` : null,
        tipo: "acta",
      };
    }
    case "audiencia_reasignada":
      return { accion: "reasignó una audiencia a otro abogado", detalle: null, tipo: "audiencia" };
    case "audiencia_actualizada":
      return { accion: "reprogramó una audiencia", detalle: null, tipo: "audiencia" };
    case "audiencia_vinculada":
      return { accion: "vinculó una audiencia a la carpeta", detalle: null, tipo: "audiencia" };
    case "Carpeta creada manualmente":
      return { accion: "creó la carpeta", detalle: null, tipo: "alta" };
    case "Carpeta actualizada": {
      const campos = Array.isArray(m.fieldsUpdated) ? (m.fieldsUpdated as string[]) : [];
      const frases = campos.map((c) => CAMPOS[c]).filter(Boolean);
      return {
        accion: frases.length ? frases.join(" y ") : "actualizó la carpeta",
        detalle: null,
        tipo: "carpeta",
      };
    }
    default:
      return { accion: entry.accionRealizada, detalle: null, tipo: "carpeta" };
  }
}

/** "hace 5 min", "hace 3 h", "ayer", "hace 4 días", o la fecha. */
export function tiempoRelativo(iso: string, ahora: Date = new Date()): string {
  const diff = (ahora.getTime() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "recién";
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  const dias = Math.floor(diff / 86400);
  if (dias === 1) return "ayer";
  if (dias < 30) return `hace ${dias} días`;
  return new Date(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
