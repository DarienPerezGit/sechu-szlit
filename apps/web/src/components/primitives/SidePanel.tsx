import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IconButton } from "./Button";

const SALIDA_MS = 200;

/**
 * Panel lateral (side peek). Entra y sale por la derecha (mismo camino),
 * no bloquea el contexto y vuelve el foco a donde estaba al cerrarse.
 */
export function SidePanel({
  title,
  onClose,
  children,
  actions,
  footer,
  width = "md",
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  width?: "md" | "lg";
}) {
  const ref = useRef<HTMLElement>(null);
  const previo = useRef<Element | null>(null);
  const [saliendo, setSaliendo] = useState(false);

  const cerrar = useCallback(() => {
    setSaliendo(true);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(onClose, reduce ? 0 : SALIDA_MS);
  }, [onClose]);

  useEffect(() => {
    previo.current = document.activeElement;
    ref.current?.focus();
    return () => {
      (previo.current as HTMLElement | null)?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector(".popover, .modal-overlay")) cerrar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cerrar]);

  return createPortal(
    <div className={`peek-layer${saliendo ? " is-leaving" : ""}`}>
      <div className="peek-scrim" onMouseDown={cerrar} aria-hidden="true" />
      <aside
        ref={ref}
        className={`peek peek--${width}`}
        role="dialog"
        aria-modal="false"
        aria-label={typeof title === "string" ? title : undefined}
        tabIndex={-1}
      >
        <header className="peek__head">
          <div className="peek__title">{title}</div>
          <div className="peek__actions">
            {actions}
            <IconButton icon={X} label="Cerrar panel" onClick={cerrar} />
          </div>
        </header>
        <div className="peek__body">{children}</div>
        {footer && <footer className="peek__foot">{footer}</footer>}
      </aside>
    </div>,
    document.body,
  );
}
