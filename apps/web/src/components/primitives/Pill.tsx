import type { ReactNode } from "react";
import { codigoTipoAudiencia, tonoEstadoCaso, type Tono } from "../../lib/tonos";

/** Pill con borde y fondo suave (no relleno saturado). */
export function Pill({ tono = "neutral", children, size = "md" }: { tono?: Tono; children: ReactNode; size?: "sm" | "md" }) {
  return <span className={`pill pill--${tono} pill--${size}`}>{children}</span>;
}

export function EstadoPill({ codigo, nombre, size }: { codigo: string | undefined; nombre: string | undefined; size?: "sm" | "md" }) {
  return (
    <Pill tono={tonoEstadoCaso(codigo)} size={size}>
      {nombre ?? "—"}
    </Pill>
  );
}

/** Chip del tipo de audiencia con su tinte. */
export function TipoChip({ nombre, size = "md" }: { nombre: string | null | undefined; size?: "sm" | "md" }) {
  if (!nombre) return null;
  return <span className={`tipo-chip tipo-chip--${codigoTipoAudiencia(nombre)} tipo-chip--${size}`}>{nombre}</span>;
}

/** Sector: texto neutro, nunca con color. */
export function SectorChip({ nombre }: { nombre: string | undefined }) {
  return <span className="sector-chip">{nombre ?? "—"}</span>;
}
