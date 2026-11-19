import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Audiencia, MiembroEquipo } from "../../lib/domain";
import { inicioGrillaMes } from "../../lib/calendario";
import { capitalize, fmtHora, toYmd } from "../../lib/format";
import { apellidoCaratula, nombreDe } from "../../lib/persona";
import { codigoTipoAudiencia } from "../../lib/tonos";
import { Avatar, IconButton } from "../../components/primitives";
import type { AbrirEvento } from "./Grillas";

/** Mini calendario mensual (ref. 3): marca hoy, el rango visible y los días con audiencias. */
export function MiniMes({
  mes,
  onMes,
  seleccion,
  conAudiencias,
  onDia,
}: {
  mes: Date;
  onMes: (d: Date) => void;
  seleccion: Set<string>;
  conAudiencias: Set<string>;
  onDia: (d: Date) => void;
}) {
  const ini = inicioGrillaMes(mes);
  const dias = Array.from({ length: 42 }, (_, i) => new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + i));
  const hoy = toYmd(new Date());
  const titulo = capitalize(mes.toLocaleDateString("es-AR", { month: "long", year: "numeric" }));
  return (
    <section className="minimes" aria-label={`Mini calendario: ${titulo}`}>
      <header className="minimes__head">
        <span className="minimes__titulo">{titulo}</span>
        <span>
          <IconButton icon={ChevronLeft} size="sm" label="Mes anterior" onClick={() => onMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))} />
          <IconButton icon={ChevronRight} size="sm" label="Mes siguiente" onClick={() => onMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))} />
        </span>
      </header>
      <div className="minimes__grid">
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <span key={i} className="minimes__sem" aria-hidden="true">
            {d}
          </span>
        ))}
        {dias.map((d) => {
          const ymd = toYmd(d);
          const cls = [
            "minimes__dia",
            "num",
            d.getMonth() !== mes.getMonth() && "is-fuera",
            ymd === hoy && "is-hoy",
            seleccion.has(ymd) && "is-sel",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={ymd}
              type="button"
              className={cls}
              onClick={() => onDia(d)}
              aria-label={`${d.getDate()} de ${d.toLocaleDateString("es-AR", { month: "long" })}${conAudiencias.has(ymd) ? ", con audiencias" : ""}`}
              aria-pressed={seleccion.has(ymd)}
            >
              {d.getDate()}
              {conAudiencias.has(ymd) && <span className="minimes__punto" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function ProximasAudiencias({ audiencias, onAbrir, limite = 6 }: { audiencias: Audiencia[]; onAbrir: AbrirEvento; limite?: number }) {
  const lista = audiencias.filter((a) => a.estado === "pendiente").slice(0, limite);
  return (
    <section className="panel-seccion" aria-labelledby="prox-titulo">
      <h2 className="panel-seccion__titulo" id="prox-titulo">
        Próximas audiencias
      </h2>
      {lista.length === 0 ? (
        <p className="panel-seccion__vacio">No hay audiencias en los próximos días.</p>
      ) : (
        <ul className="proximas">
          {lista.map((a) => {
            const d = new Date(`${a.fecha}T00:00:00`);
            return (
              <li key={a.id}>
                <button type="button" className="proxima" onClick={(e) => onAbrir(a, e.currentTarget)}>
                  <span className={`proxima__barra tinte--${codigoTipoAudiencia(a.tipoNombre)}`} aria-hidden="true" />
                  <span className="proxima__texto">
                    <span className="proxima__titulo">
                      {a.tipoNombre ?? "Audiencia"} · {apellidoCaratula(a.caratula)}
                    </span>
                    <span className="proxima__meta num">
                      {capitalize(d.toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, ""))} ·{" "}
                      {fmtHora(a.hora)} · {nombreDe(a.abogadoEmail)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** "Mis calendarios" (ref. 3): un checkbox por abogado para filtrar la agenda. */
export function Calendarios({
  abogados,
  visibles,
  onCambio,
}: {
  abogados: MiembroEquipo[];
  visibles: Set<string>;
  onCambio: (ids: Set<string>) => void;
}) {
  const todos = abogados.every((m) => visibles.has(m.id));
  return (
    <section className="panel-seccion" aria-labelledby="cal-titulo">
      <div className="panel-seccion__head">
        <h2 className="panel-seccion__titulo" id="cal-titulo">
          Calendarios
        </h2>
        <button type="button" className="link link--sutil" onClick={() => onCambio(todos ? new Set() : new Set(abogados.map((m) => m.id)))}>
          {todos ? "Ninguno" : "Todos"}
        </button>
      </div>
      <ul className="calendarios">
        {abogados.map((m) => (
          <li key={m.id}>
            <label className="calendarios__item">
              <input
                type="checkbox"
                checked={visibles.has(m.id)}
                onChange={() => {
                  const next = new Set(visibles);
                  if (next.has(m.id)) next.delete(m.id);
                  else next.add(m.id);
                  onCambio(next);
                }}
              />
              <Avatar email={m.email} size="sm" />
              <span>
                {nombreDe(m.email)}
                {m.esTitular && <span className="muted"> · titular</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
