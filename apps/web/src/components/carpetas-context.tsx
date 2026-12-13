import { createContext, useContext } from "react";
import type { Carpeta } from "../lib/domain";

/**
 * Lista de carpetas compartida por el Shell (contadores del sidebar, búsqueda global)
 * y las vistas. Una sola carga; quien modifica una carpeta llama a `recargar`.
 */
export interface CarpetasCtx {
  carpetas: Carpeta[] | undefined;
  error: unknown;
  cargando: boolean;
  recargar: () => void;
}

export const CarpetasContext = createContext<CarpetasCtx>({
  carpetas: undefined,
  error: undefined,
  cargando: false,
  recargar: () => {},
});

export const useCarpetas = () => useContext(CarpetasContext);
