import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Icon } from "./Icon";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  iconEnd?: LucideIcon;
  children?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", icon, iconEnd, className, children, type = "button", ...rest },
  ref,
) {
  const cls = ["btn", `btn--${variant}`, `btn--${size}`, className].filter(Boolean).join(" ");
  return (
    <button ref={ref} type={type} className={cls} {...rest}>
      {icon && <Icon as={icon} />}
      {children}
      {iconEnd && <Icon as={iconEnd} />}
    </button>
  );
});

/** Botón solo ícono: el `label` es obligatorio porque es su nombre accesible. */
export const IconButton = forwardRef<
  HTMLButtonElement,
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
    icon: LucideIcon;
    label: string;
    variant?: Variant;
    size?: Size;
    iconSize?: 16 | 18 | 20;
  }
>(function IconButton({ icon, label, variant = "ghost", size = "md", iconSize = 16, className, type = "button", ...rest }, ref) {
  const cls = ["btn", "btn--icon", `btn--${variant}`, `btn--${size}`, className].filter(Boolean).join(" ");
  return (
    <button ref={ref} type={type} className={cls} aria-label={label} title={label} {...rest}>
      <Icon as={icon} size={iconSize} />
    </button>
  );
});
