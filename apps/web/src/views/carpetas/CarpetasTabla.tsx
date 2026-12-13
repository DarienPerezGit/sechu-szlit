import { useRef, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, Clock, ExternalLink, MoreVertical, PanelRight } from "lucide-react";
import type { Audiencia, Carpeta } from "../../lib/domain";
import { rangoPaginas } from "../../lib/carpetas-lista";
import { fmtDate, fmtHora } from "../../lib/format";
import { esInminente } from "../../lib/tonos";
import { Caratula, EstadoPill, Icon, IconButton, MenuButton, Persona, SectorChip, type MenuItem } from "../../components/primitives";
import { useApp } from "../../components/ui";

export interface FilaAcciones {
  abrir: (c: Carpeta) => void;
  abrirPagina: (c: Carpeta) => void;
}

/** Tabla densa (ref. 7). Fila entera clickeable; flechas arriba/abajo para moverse. */
export function CarpetasTabla({
  carpetas,
  proximas,
  seleccion,
  onSeleccion,
  acciones,
}: {
  carpetas: Carpeta[];
  proximas: Map<string, Audiencia>;
  /** null = sin selección múltiple (solo el titular la tiene). */
  seleccion: Set<string> | null;
  onSeleccion: (ids: Set<string>) => void;
  acciones: FilaAcciones;
}) {
  const { catalogos, equipo } = useApp();
  const tbody = useRef<HTMLTableSectionElement>(null);
  const estadoPorId = new Map(catalogos.estadosCaso.map((e) => [e.id, e]));
  const sectorPorId = new Map(catalogos.sectores.map((s) => [s.id, s]));
  const emailPorId = new Map(equipo.map((m) => [m.id, m.email]));
  const todas = seleccion !== null && carpetas.length > 0 && carpetas.every((c) => seleccion.has(c.id));

  const onKeyDownFila = (event: KeyboardEvent<HTMLTableRowElement>, c: Carpeta) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      acciones.abrir(c);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const filas = [...(tbody.current?.querySelectorAll<HTMLTableRowElement>("tr[data-fila]") ?? [])];
    const i = filas.indexOf(event.currentTarget);
    filas[event.key === "ArrowDown" ? Math.min(i + 1, filas.length - 1) : Math.max(i - 1, 0)]?.focus();
  };

  const toggle = (id: string) => {
    if (!seleccion) return;
    const next = new Set(seleccion);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSeleccion(next);
  };

  const menu = (c: Carpeta): MenuItem[] => [
    { label: "Abrir en panel", icon: PanelRight, onSelect: () => acciones.abrir(c) },
    { label: "Abrir en página completa", icon: ExternalLink, onSelect: () => acciones.abrirPagina(c) },
  ];

  return (
    <>
      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              {seleccion && (
                <th scope="col" className="col-check">
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todas las carpetas de la página"
                    checked={todas}
                    onChange={() => onSeleccion(todas ? new Set() : new Set(carpetas.map((c) => c.id)))}
                  />
                </th>
              )}
              <th scope="col">Carátula</th>
              <th scope="col">Demandada</th>
              <th scope="col">Sector</th>
              <th scope="col">Estado</th>
              <th scope="col">Próxima audiencia</th>
              <th scope="col">Responsable</th>
              <th scope="col" className="col-menu">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody ref={tbody}>
            {carpetas.map((c) => {
              const estado = estadoPorId.get(c.estadoCasoId);
              const prox = proximas.get(c.id);
              const marcada = seleccion?.has(c.id) ?? false;
              return (
                <tr
                  key={c.id}
                  data-fila
                  tabIndex={0}
                  className={marcada ? "is-selected" : undefined}
                  aria-label={`${c.caratula}, expediente ${c.expediente}`}
                  onClick={() => acciones.abrir(c)}
                  onKeyDown={(e) => onKeyDownFila(e, c)}
                >
                  {seleccion && (
                    <td className="col-check" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" aria-label={`Seleccionar ${c.caratula}`} checked={marcada} onChange={() => toggle(c.id)} />
                    </td>
                  )}
                  <td className="col-caratula">
                    <Caratula caratula={c.caratula} expediente={c.expediente} />
                  </td>
                  <td className="col-demandada" title={c.demandada}>
                    {c.demandada}
                  </td>
                  <td>
                    <SectorChip nombre={sectorPorId.get(c.sectorActualId)?.nombre} />
                  </td>
                  <td>
                    <EstadoPill codigo={estado?.codigo} nombre={estado?.nombre} />
                  </td>
                  <td>
                    <ProximaAudiencia audiencia={prox} />
                  </td>
                  <td>
                    <Persona email={emailPorId.get(c.abogadoResponsableId)} />
                  </td>
                  <td className="col-menu" onClick={(e) => e.stopPropagation()}>
                    <MenuButton
                      label={`Acciones de ${c.caratula}`}
                      items={menu(c)}
                      renderTrigger={(p) => <IconButton {...p} icon={MoreVertical} size="sm" label={`Acciones de ${c.caratula}`} />}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile: cada fila pasa a una card compacta */}
      <ul className="carpeta-cards" aria-label="Carpetas">
        {carpetas.map((c) => {
          const estado = estadoPorId.get(c.estadoCasoId);
          return (
            <li key={c.id}>
              <button type="button" className="carpeta-card" onClick={() => acciones.abrir(c)}>
                <span className="carpeta-card__top">
                  <Caratula caratula={c.caratula} expediente={c.expediente} />
                  <EstadoPill codigo={estado?.codigo} nombre={estado?.nombre} size="sm" />
                </span>
                <ProximaAudiencia audiencia={proximas.get(c.id)} />
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function ProximaAudiencia({ audiencia: a }: { audiencia: Audiencia | undefined }) {
  if (!a) return <span className="prox prox--vacia">Sin audiencia</span>;
  const pronto = esInminente(a.fecha, a.hora);
  return (
    <span className={`prox num${pronto ? " prox--pronto" : ""}`} title={pronto ? "Faltan menos de 48 hs" : undefined}>
      <Icon as={Clock} size={14} />
      {fmtDate(a.fecha)} · {fmtHora(a.hora)}
      {pronto && <span className="sr-only"> (faltan menos de 48 horas)</span>}
    </span>
  );
}

export function Paginacion({
  pagina,
  paginas,
  total,
  desde,
  hasta,
  onPagina,
}: {
  pagina: number;
  paginas: number;
  total: number;
  desde: number;
  hasta: number;
  onPagina: (p: number) => void;
}) {
  return (
    <nav className="paginacion" aria-label="Paginación">
      <p className="paginacion__info num">
        {total === 0 ? "Sin resultados" : `Mostrando ${desde}–${hasta} de ${total}`}
      </p>
      {paginas > 1 && (
        <div className="paginacion__ctrl">
          <button type="button" className="pag-btn" disabled={pagina === 1} onClick={() => onPagina(pagina - 1)}>
            <Icon as={ArrowLeft} />
            <span className="hide-sm">Anterior</span>
          </button>
          {rangoPaginas(pagina, paginas).map((p, i) =>
            p === "…" ? (
              <span key={`e${i}`} className="pag-btn pag-btn--gap" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                className={`pag-btn num${p === pagina ? " is-current" : ""}`}
                aria-current={p === pagina ? "page" : undefined}
                aria-label={`Página ${p}`}
                onClick={() => onPagina(p)}
              >
                {p}
              </button>
            ),
          )}
          <button type="button" className="pag-btn" disabled={pagina === paginas} onClick={() => onPagina(pagina + 1)}>
            <span className="hide-sm">Siguiente</span>
            <Icon as={ArrowRight} />
          </button>
        </div>
      )}
    </nav>
  );
}
