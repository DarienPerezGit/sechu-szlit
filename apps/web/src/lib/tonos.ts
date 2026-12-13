/*
 * Traducción de códigos de catálogo a tonos visuales.
 * El color semántico se reserva para estados y alertas; el sector nunca lleva color.
 */

export type Tono = "tramite" | "conciliado" | "desestimado" | "neutral" | "alerta";

/** Estado del caso → tono de la pill. */
export function tonoEstadoCaso(codigo: string | undefined): Tono {
  switch (codigo) {
    case "en_tramite":
      return "tramite";
    case "conciliado":
      return "conciliado";
    case "desestimado":
      return "desestimado";
    default:
      return "neutral";
  }
}

/** Tipo de acta (resultado) → tono de la pill. */
export function tonoTipoActa(codigo: string | undefined): Tono {
  switch (codigo) {
    case "acuerdo":
      return "conciliado";
    case "desistimiento":
      return "desestimado";
    case "pase_segunda_fecha":
      return "alerta";
    default:
      return "neutral";
  }
}

/** Estado de la audiencia → tono. */
export function tonoEstadoAudiencia(estado: string): Tono {
  switch (estado) {
    case "pendiente":
      return "alerta";
    case "realizada":
    case "conciliada":
      return "conciliado";
    case "sin_acuerdo":
      return "desestimado";
    default:
      return "neutral";
  }
}

/** "sin_acuerdo" → "Sin acuerdo". */
export function etiquetaEstadoAudiencia(estado: string): string {
  const t = estado.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const TIPOS_AUDIENCIA = ["seclo", "judicial", "accidente", "comunicacion", "mediacion", "consulta"] as const;
export type TipoAudienciaCodigo = (typeof TIPOS_AUDIENCIA)[number];

/** Código del tipo de audiencia a partir de su nombre visible (la audiencia trae el nombre, no el código). */
export function codigoTipoAudiencia(nombre: string | null | undefined): TipoAudienciaCodigo {
  const n = (nombre ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
  return (TIPOS_AUDIENCIA as readonly string[]).includes(n) ? (n as TipoAudienciaCodigo) : "consulta";
}

/** Sectores del pipeline en orden; los verticales van aparte. */
export const SECTORES_PIPELINE = ["comunicaciones", "seclo", "redaccion", "procesal"] as const;

/** Menos de 48 hs hasta la audiencia: se muestra en ámbar. */
export function esInminente(fecha: string, hora: string, ahora: Date = new Date()): boolean {
  const [y, m, d] = fecha.split("-").map(Number);
  const [hh, mm] = hora.split(":").map(Number);
  const cuando = new Date(y, m - 1, d, hh || 0, mm || 0);
  const diff = cuando.getTime() - ahora.getTime();
  return diff >= 0 && diff < 48 * 3600 * 1000;
}
