import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Audiencia, Carpeta, Catalogos, MiembroEquipo, Perfil } from "../lib/domain";
import { ApiError } from "../lib/api";
import { X } from "lucide-react";
import { colorFor, alias } from "../lib/format";
import { IconButton, Spinner } from "./primitives";

/* ---------- Contexto de la app (catálogos, equipo, usuario, toast) ---------- */

export interface AppContextValue {
  catalogos: Catalogos;
  equipo: MiembroEquipo[];
  userId: string;
  perfil: Perfil | null;
  toast: (message: string) => void;
}

/*
 * Espejo en pantalla de las políticas de la API (apps/api/src/authorization.ts).
 * Solo ocultan lo que el servidor rechazaría: la regla real vive en la API.
 */
export const puedeCrearCarpeta = (ctx: Pick<AppContextValue, "perfil">) =>
  ctx.perfil === "titular" || ctx.perfil === "abogado";

export const puedeEditarCarpeta = (
  ctx: Pick<AppContextValue, "perfil" | "userId">,
  carpeta: Pick<Carpeta, "abogadoResponsableId">,
) => ctx.perfil === "titular" || (ctx.perfil === "abogado" && carpeta.abogadoResponsableId === ctx.userId);

/**
 * Procuración sobre una carpeta (agendar audiencias, vincular actas):
 * el asistente, el titular y el abogado responsable.
 */
export const puedeTrabajarEnCarpeta = (
  ctx: Pick<AppContextValue, "perfil" | "userId">,
  carpeta: Pick<Carpeta, "abogadoResponsableId">,
) => ctx.perfil === "asistente" || ctx.perfil === "titular" || (ctx.perfil === "abogado" && carpeta.abogadoResponsableId === ctx.userId);

/** Reasignar el responsable de una carpeta: solo el titular. */
export const puedeReasignarCarpeta = (ctx: Pick<AppContextValue, "perfil">) => ctx.perfil === "titular";

/** El abogado común abre solo sus carpetas; puede asistir a audiencias de un colega sin poder abrirlas. */
export const puedeVerCarpeta = (
  ctx: Pick<AppContextValue, "perfil" | "userId">,
  carpeta: { abogadoResponsableId: string | null | undefined },
) => ctx.perfil !== "abogado" || carpeta.abogadoResponsableId === ctx.userId;

/** Delegar (cubrir a un colega) pasa por el titular o por procuración. */
export const puedeReasignarAudiencia = (ctx: Pick<AppContextValue, "perfil">) =>
  ctx.perfil === "titular" || ctx.perfil === "asistente";

/** Cada uno edita exactamente lo que ve en su agenda. */
export const puedeEditarAudiencia = (ctx: Pick<AppContextValue, "perfil" | "userId">, a: Audiencia) =>
  ctx.perfil !== "abogado" || a.abogadoId === ctx.userId || a.carpetaAbogadoResponsableId === ctx.userId;

/** El abogado común agenda solo para sí; el titular y el asistente, para cualquiera. */
export const agendaPara = (ctx: Pick<AppContextValue, "perfil" | "userId" | "equipo">) =>
  ctx.perfil === "abogado" ? ctx.equipo.filter((m) => m.id === ctx.userId) : ctx.equipo;

export const PERFIL_LABEL: Record<Perfil, string> = {
  titular: "Titular",
  abogado: "Abogado",
  asistente: "Asistente",
};

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp fuera de AppContext");
  return ctx;
}

/** Mensaje legible para mostrar al usuario a partir de cualquier error. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.serverMessage ?? `Error ${error.status}`;
  if (error instanceof Error) return error.message;
  return "Error inesperado";
}

export function useToast(): [string | null, (message: string) => void] {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 3000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [message, show];
}

/* ---------- Primitivas visuales ---------- */

export function Modal({
  title,
  onClose,
  children,
  footer,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
        <div className="modal-head">
          <h3>{title}</h3>
          <IconButton icon={X} label="Cerrar" size="sm" onClick={onClose} />
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function AbogadoTag({ email }: { email: string | null | undefined }) {
  if (!email) return null;
  return (
    <span className="abogado-tag" style={{ background: colorFor(email) }}>
      {alias(email)}
    </span>
  );
}

export function TipoBadge({ nombre, color }: { nombre: string | null; color: string | null }) {
  if (!nombre) return null;
  return (
    <span className="tipo-badge" style={{ background: color ?? "#6b6b66" }}>
      {nombre}
    </span>
  );
}

export function Loading({ label = "Cargando…" }: { label?: string }) {
  return <Spinner label={label} />;
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="notice notice--error error-box" role="alert">
      <span>{errorMessage(error)}</span>
      {onRetry && (
        <button type="button" className="btn btn--secondary btn--sm" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  );
}

/** Carga asíncrona simple con recarga manual. */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: unknown; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((prev) => ({ data: prev.data, loading: true }));
    load().then(
      (data) => alive && setState({ data, loading: false }),
      (error) => alive && setState({ error, loading: false }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
