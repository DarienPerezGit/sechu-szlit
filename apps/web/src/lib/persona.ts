/*
 * Los integrantes no tienen nombre en la base, solo email.
 * Derivamos un nombre legible y las iniciales del alias del correo.
 */

const partes = (email: string | null | undefined): string[] =>
  (email ?? "")
    .split("@")[0]
    .split(/[._-]+/)
    .filter(Boolean);

const capitalizar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "maria.lopez@x" → "Maria Lopez"; "abogado1@x" → "Abogado1". */
export function nombreDe(email: string | null | undefined): string {
  const p = partes(email);
  return p.length ? p.map(capitalizar).join(" ") : "—";
}

/** "maria.lopez@x" → "ML"; "admin@x" → "AD". */
export function inicialesDe(email: string | null | undefined): string {
  const p = partes(email);
  if (p.length === 0) return "?";
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return (p[0][0] + p[1][0]).toUpperCase();
}

/** Apellido de la carátula: "Fernández, Carla c/ Textil…" → "Fernández". */
export function apellidoCaratula(caratula: string | null | undefined): string {
  if (!caratula) return "Sin carpeta";
  return caratula.split(/[,]| c\//i)[0].trim();
}
