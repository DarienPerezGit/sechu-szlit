import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Icon } from "./Icon";

/** Estado vacío: dice qué pasa y qué hacer, sin ilustraciones. */
export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      {icon && (
        <span className="empty-state__icon">
          <Icon as={icon} size={20} />
        </span>
      )}
      <p className="empty-state__title">{title}</p>
      {children && <p className="empty-state__text">{children}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

/** Bloque carátula + expediente: la unidad de trabajo del estudio, siempre igual. */
export function Caratula({
  caratula,
  expediente,
  size = "md",
}: {
  caratula: string | null | undefined;
  expediente: string | null | undefined;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <span className={`caratula caratula--${size}`}>
      <span className="caratula__titulo" title={caratula ?? undefined}>
        {caratula ?? "Sin carpeta"}
      </span>
      {expediente && <span className="caratula__expte num">{expediente}</span>}
    </span>
  );
}

export function Spinner({ label = "Cargando…" }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <span className="loading__dot" aria-hidden="true" />
      {label}
    </div>
  );
}
