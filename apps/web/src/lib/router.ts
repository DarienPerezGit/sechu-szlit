import { useEffect, useState } from "react";

/*
 * Router mínimo por hash: no necesita configuración en Vercel ni dependencias.
 *   #/inicio · #/carpetas?sector=seclo&vista=tablero · #/carpetas/<id> · #/calendario · #/actas · #/equipo
 */

export type Seccion = "inicio" | "carpetas" | "calendario" | "actas" | "equipo";

export interface Ruta {
  seccion: Seccion;
  /** Carpeta abierta en página completa (#/carpetas/<id>). */
  carpetaId?: string;
  query: URLSearchParams;
}

const SECCIONES: Seccion[] = ["inicio", "carpetas", "calendario", "actas", "equipo"];

export function parseHash(hash: string): Ruta {
  const limpio = hash.replace(/^#\/?/, "");
  const [path, qs = ""] = limpio.split("?");
  const [primero, segundo] = path.split("/");
  const seccion = (SECCIONES as string[]).includes(primero) ? (primero as Seccion) : "inicio";
  return {
    seccion,
    carpetaId: seccion === "carpetas" && segundo ? decodeURIComponent(segundo) : undefined,
    query: new URLSearchParams(qs),
  };
}

export function hrefDe(seccion: Seccion, query?: Record<string, string | undefined>, carpetaId?: string): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v) params.set(k, v);
  const qs = params.toString();
  return `#/${seccion}${carpetaId ? `/${encodeURIComponent(carpetaId)}` : ""}${qs ? `?${qs}` : ""}`;
}

export function navegar(href: string) {
  if (window.location.hash !== href) window.location.hash = href;
}

export function useRuta(): Ruta {
  const [ruta, setRuta] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRuta(parseHash(window.location.hash));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return ruta;
}
