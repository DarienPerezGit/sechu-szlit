import { inicialesDe, nombreDe } from "../../lib/persona";

/** Iniciales en un círculo neutro. Sin fotos. */
export function Avatar({ email, size = "md" }: { email: string | null | undefined; size?: "sm" | "md" | "lg" }) {
  return (
    <span className={`avatar avatar--${size}`} aria-hidden="true">
      {inicialesDe(email)}
    </span>
  );
}

/** Avatar + nombre, para columnas de responsable y feeds. */
export function Persona({ email, size = "sm", sufijo }: { email: string | null | undefined; size?: "sm" | "md"; sufijo?: string }) {
  if (!email) return <span className="persona persona--vacia">—</span>;
  return (
    <span className="persona">
      <Avatar email={email} size={size} />
      <span className="persona__nombre">
        {nombreDe(email)}
        {sufijo && <span className="persona__sufijo"> {sufijo}</span>}
      </span>
    </span>
  );
}
