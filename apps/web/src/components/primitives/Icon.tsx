import type { LucideIcon } from "lucide-react";

/**
 * Único punto de entrada para íconos: siempre Lucide, trazo 1.5 y currentColor.
 * 16px en tablas y botones, 18–20px en la navegación.
 * Sin `label` el ícono es decorativo (aria-hidden); con `label` se anuncia.
 */
export function Icon({
  as: Glyph,
  size = 16,
  label,
  className,
}: {
  as: LucideIcon;
  size?: 16 | 18 | 20 | 14 | 12 | 24;
  label?: string;
  className?: string;
}) {
  return (
    <Glyph
      size={size}
      strokeWidth={1.5}
      color="currentColor"
      className={className ? `icon ${className}` : "icon"}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
      focusable={false}
    />
  );
}
