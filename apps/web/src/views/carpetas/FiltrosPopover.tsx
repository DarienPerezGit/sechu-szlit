import { useState } from "react";
import { ListFilter, X } from "lucide-react";
import type { Filtros } from "../../lib/carpetas-lista";
import { contarFiltros } from "../../lib/carpetas-lista";
import { fmtDate } from "../../lib/format";
import { nombreDe } from "../../lib/persona";
import { Button, Icon, Popover } from "../../components/primitives";
import { useApp } from "../../components/ui";

/**
 * Constructor de filtros simplificado (ref. 4): condiciones planas, sin grupos.
 * El responsable no aparece para el abogado, que solo ve sus carpetas.
 */
export function FiltrosPopover({
  filtros,
  onChange,
}: {
  filtros: Filtros;
  onChange: (cambios: Partial<Filtros>) => void;
}) {
  const { catalogos, equipo, perfil } = useApp();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [abierto, setAbierto] = useState(false);
  const n = contarFiltros(filtros);
  const abogados = equipo.filter((m) => m.rol === "abogado");

  return (
    <>
      <Button
        ref={setAnchor}
        icon={ListFilter}
        size="sm"
        aria-haspopup="dialog"
        aria-expanded={abierto}
        onClick={() => setAbierto((a) => !a)}
      >
        {n > 0 ? (
          <>
            Filtros <span className="btn__count num">{n}</span>
          </>
        ) : (
          "Filtrar"
        )}
      </Button>
      <Popover anchor={anchor} open={abierto} onClose={() => setAbierto(false)} label="Filtros" className="filtros">
        <div className="filtros__grid">
          {perfil !== "abogado" && (
            <Condicion etiqueta="Responsable" id="f-responsable">
              <select
                id="f-responsable"
                value={filtros.responsableId ?? ""}
                onChange={(e) => onChange({ responsableId: e.target.value || null })}
              >
                <option value="">Cualquiera</option>
                {abogados.map((m) => (
                  <option key={m.id} value={m.id}>
                    {nombreDe(m.email)}
                  </option>
                ))}
              </select>
            </Condicion>
          )}
          <Condicion etiqueta="Sector" id="f-sector">
            <select
              id="f-sector"
              value={filtros.sectorId ?? ""}
              onChange={(e) => onChange({ sectorId: e.target.value ? Number(e.target.value) : null })}
            >
              <option value="">Cualquiera</option>
              {catalogos.sectores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </Condicion>
          <Condicion etiqueta="Próxima audiencia" operador="antes de" id="f-audiencia">
            <input
              id="f-audiencia"
              type="date"
              value={filtros.audienciaAntesDe ?? ""}
              onChange={(e) => onChange({ audienciaAntesDe: e.target.value || null })}
            />
          </Condicion>
        </div>
        <div className="filtros__foot">
          <Button
            variant="ghost"
            size="sm"
            disabled={n === 0}
            onClick={() => onChange({ responsableId: null, sectorId: null, audienciaAntesDe: null })}
          >
            Quitar filtros
          </Button>
          <Button size="sm" variant="primary" onClick={() => setAbierto(false)}>
            Listo
          </Button>
        </div>
      </Popover>
    </>
  );
}

function Condicion({ etiqueta, operador = "es", id, children }: { etiqueta: string; operador?: string; id: string; children: React.ReactNode }) {
  return (
    <>
      <label className="filtros__campo" htmlFor={id}>
        {etiqueta}
      </label>
      <span className="filtros__op">{operador}</span>
      <div className="filtros__valor">{children}</div>
    </>
  );
}

/** Chips removibles con los filtros activos. */
export function FiltrosChips({ filtros, onChange }: { filtros: Filtros; onChange: (cambios: Partial<Filtros>) => void }) {
  const { catalogos, equipo } = useApp();
  const chips: { key: string; texto: string; quitar: () => void }[] = [];
  if (filtros.responsableId) {
    const m = equipo.find((x) => x.id === filtros.responsableId);
    chips.push({ key: "r", texto: `Responsable: ${nombreDe(m?.email)}`, quitar: () => onChange({ responsableId: null }) });
  }
  if (filtros.sectorId) {
    const s = catalogos.sectores.find((x) => x.id === filtros.sectorId);
    chips.push({ key: "s", texto: `Sector: ${s?.nombre ?? "—"}`, quitar: () => onChange({ sectorId: null }) });
  }
  if (filtros.audienciaAntesDe) {
    chips.push({
      key: "a",
      texto: `Audiencia antes del ${fmtDate(filtros.audienciaAntesDe)}`,
      quitar: () => onChange({ audienciaAntesDe: null }),
    });
  }
  if (chips.length === 0) return null;
  return (
    <ul className="chips" aria-label="Filtros activos">
      {chips.map((c) => (
        <li key={c.key} className="chip">
          <span className="num">{c.texto}</span>
          <button type="button" className="chip__quitar" aria-label={`Quitar filtro ${c.texto}`} onClick={c.quitar}>
            <Icon as={X} size={12} />
          </button>
        </li>
      ))}
    </ul>
  );
}
