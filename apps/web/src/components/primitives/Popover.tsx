import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { Icon } from "./Icon";

type Placement = "bottom-start" | "bottom-end" | "right-start";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const GAP = 6;
const MARGIN = 8;

/**
 * Capa flotante anclada a su disparador. Se abre desde el disparador
 * (transform-origin), se cierra con Escape o clic afuera y devuelve el foco.
 */
export function Popover({
  anchor,
  open,
  onClose,
  children,
  placement = "bottom-start",
  label,
  role = "dialog",
  className,
  autoFocus = true,
}: {
  anchor: HTMLElement | null;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  placement?: Placement;
  label?: string;
  role?: "dialog" | "menu" | "listbox";
  className?: string;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: "hidden" });

  const position = useCallback(() => {
    const pop = ref.current;
    if (!anchor || !pop) return;
    const a = anchor.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left: number;
    let top: number;
    let origin: string;
    if (placement === "right-start") {
      left = a.right + GAP;
      if (left + w > vw - MARGIN) left = a.left - w - GAP;
      top = a.top;
      origin = left < a.left ? "top right" : "top left";
    } else {
      left = placement === "bottom-end" ? a.right - w : a.left;
      top = a.bottom + GAP;
      origin = placement === "bottom-end" ? "top right" : "top left";
      if (top + h > vh - MARGIN && a.top - h - GAP > MARGIN) {
        top = a.top - h - GAP;
        origin = origin.replace("top", "bottom");
      }
    }
    left = Math.max(MARGIN, Math.min(left, vw - w - MARGIN));
    top = Math.max(MARGIN, Math.min(top, vh - h - MARGIN));
    setStyle({ left, top, transformOrigin: origin });
  }, [anchor, placement]);

  useLayoutEffect(() => {
    if (!open) return;
    position();
  }, [open, position, children]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => position();
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (ref.current?.contains(target) || anchor?.contains(target)) return;
      onClose();
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open, anchor, onClose, position]);

  useEffect(() => {
    if (!open || !autoFocus) return;
    const first = ref.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? ref.current)?.focus();
  }, [open, autoFocus]);

  if (!open) return null;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      anchor?.focus();
    }
  };

  return createPortal(
    <div
      ref={ref}
      role={role}
      aria-label={label}
      tabIndex={-1}
      className={className ? `popover ${className}` : "popover"}
      style={style}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>,
    document.body,
  );
}

export interface MenuItem {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  tone?: "danger";
}

/** Menú de acciones con navegación por flechas. */
export function Menu({
  anchor,
  open,
  onClose,
  items,
  label,
  placement = "bottom-end",
}: {
  anchor: HTMLElement | null;
  open: boolean;
  onClose: () => void;
  items: MenuItem[];
  label: string;
  placement?: Placement;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const i = list.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (event.key === "ArrowDown") next = (i + 1) % list.length;
    else if (event.key === "ArrowUp") next = (i - 1 + list.length) % list.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = list.length - 1;
    if (next >= 0) {
      event.preventDefault();
      list[next]?.focus();
    }
  };
  return (
    <Popover anchor={anchor} open={open} onClose={onClose} role="menu" label={label} placement={placement} className="menu">
      <div onKeyDown={onKeyDown}>
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            className={`menu__item${item.tone === "danger" ? " menu__item--danger" : ""}`}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            {item.icon && <Icon as={item.icon} />}
            {item.label}
          </button>
        ))}
      </div>
    </Popover>
  );
}

/** Disparador + menú, con el estado de apertura resuelto. */
export function MenuButton({
  items,
  label,
  placement,
  renderTrigger,
}: {
  items: MenuItem[];
  label: string;
  placement?: Placement;
  renderTrigger: (props: {
    ref: (el: HTMLButtonElement | null) => void;
    onClick: (event: React.MouseEvent) => void;
    "aria-haspopup": "menu";
    "aria-expanded": boolean;
  }) => ReactNode;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      {renderTrigger({
        ref: setAnchor,
        onClick: (event) => {
          event.stopPropagation();
          setOpen((o) => !o);
        },
        "aria-haspopup": "menu",
        "aria-expanded": open,
      })}
      <Menu anchor={anchor} open={open} onClose={close} items={items} label={label} placement={placement} />
    </>
  );
}
