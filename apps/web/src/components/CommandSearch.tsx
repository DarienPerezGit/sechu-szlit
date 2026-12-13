import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { CornerDownLeft, FolderOpen, Search } from "lucide-react";
import type { Carpeta } from "../lib/domain";
import { Icon, Kbd } from "./primitives";

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Busca por carátula, expediente o demandada (sin distinguir acentos ni mayúsculas). */
export function buscarCarpetas(carpetas: Carpeta[], texto: string, limite = 8): Carpeta[] {
  const q = normalizar(texto.trim());
  if (!q) return carpetas.slice(0, limite);
  return carpetas
    .filter((c) => [c.caratula, c.expediente, c.demandada].some((campo) => normalizar(campo).includes(q)))
    .slice(0, limite);
}

/** Paleta de búsqueda global (Ctrl+K). */
export function CommandSearch({
  carpetas,
  onClose,
  onElegir,
}: {
  carpetas: Carpeta[];
  onClose: () => void;
  onElegir: (carpeta: Carpeta) => void;
}) {
  const [texto, setTexto] = useState("");
  const [activo, setActivo] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultados = useMemo(() => buscarCarpetas(carpetas, texto), [carpetas, texto]);

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => previo?.focus?.();
  }, []);
  useEffect(() => setActivo(0), [texto]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActivo((i) => Math.min(i + 1, resultados.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActivo((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter" && resultados[activo]) {
      event.preventDefault();
      onElegir(resultados[activo]);
    }
  };

  return createPortal(
    <div className="modal-overlay cmdk-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Buscar carpetas" onKeyDown={onKeyDown}>
        <div className="cmdk__input">
          <Icon as={Search} />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmdk-lista"
            aria-activedescendant={resultados[activo] ? `cmdk-${resultados[activo].id}` : undefined}
            aria-label="Buscar por carátula, expediente o demandada"
            placeholder="Buscar por carátula, expediente o demandada"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          <Kbd>Esc</Kbd>
        </div>
        <ul id="cmdk-lista" role="listbox" className="cmdk__lista" aria-label="Carpetas">
          {resultados.length === 0 && <li className="cmdk__vacio">Ninguna carpeta coincide con “{texto}”.</li>}
          {resultados.map((c, i) => (
            <li
              key={c.id}
              id={`cmdk-${c.id}`}
              role="option"
              aria-selected={i === activo}
              className={`cmdk__item${i === activo ? " is-active" : ""}`}
              onMouseEnter={() => setActivo(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                onElegir(c);
              }}
            >
              <Icon as={FolderOpen} />
              <span className="cmdk__texto">
                <span className="cmdk__caratula">{c.caratula}</span>
                <span className="cmdk__meta num">
                  {c.expediente} · {c.demandada}
                </span>
              </span>
              {i === activo && <Icon as={CornerDownLeft} className="cmdk__enter" />}
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
