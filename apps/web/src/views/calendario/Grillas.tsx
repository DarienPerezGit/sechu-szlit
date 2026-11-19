import { useEffect, useState } from "react";
import type { Audiencia } from "../../lib/domain";
import { ALTO_HORA, HORA_FIN, HORA_INICIO, agruparPorDia, ubicarEventos } from "../../lib/calendario";
import { capitalize, fmtHora, toYmd } from "../../lib/format";
import { apellidoCaratula, nombreDe } from "../../lib/persona";
import { codigoTipoAudiencia } from "../../lib/tonos";
import { EmptyState, TipoChip } from "../../components/primitives";
import { CalendarDays } from "lucide-react";

export type AbrirEvento = (a: Audiencia, anchor: HTMLElement) => void;

const DIA_CORTO = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/** Título del bloque: tipo de audiencia y apellido de la carátula. */
const tituloEvento = (a: Audiencia) => `${a.tipoNombre ?? "Audiencia"} · ${apellidoCaratula(a.caratula)}`;

function Evento({ a, onAbrir, compacto = false }: { a: Audiencia; onAbrir: AbrirEvento; compacto?: boolean }) {
  return (
    <button
      type="button"
      className={`evento tinte--${codigoTipoAudiencia(a.tipoNombre)}${a.estado !== "pendiente" ? " is-hecha" : ""}${compacto ? " evento--compacto" : ""}`}
      onClick={(e) => onAbrir(a, e.currentTarget)}
      aria-label={`${tituloEvento(a)}, ${fmtHora(a.hora)}, asiste ${nombreDe(a.abogadoEmail)}`}
    >
      <span className="evento__titulo">{tituloEvento(a)}</span>
      <span className="evento__hora num">{fmtHora(a.hora)}</span>
    </button>
  );
}

/** Grilla horaria de 8 a 18 hs para la vista Semana (lunes a viernes) y Día (ref. 6). */
export function GrillaHoras({ dias, audiencias, onAbrir }: { dias: Date[]; audiencias: Audiencia[]; onAbrir: AbrirEvento }) {
  const porDia = agruparPorDia(audiencias);
  const hoy = toYmd(new Date());
  const horas = Array.from({ length: HORA_FIN - HORA_INICIO }, (_, i) => HORA_INICIO + i);
  const ahora = useAhora();
  const minutosAhora = (ahora.getHours() - HORA_INICIO) * 60 + ahora.getMinutes();
  const lineaVisible = minutosAhora >= 0 && minutosAhora <= (HORA_FIN - HORA_INICIO) * 60;

  return (
    <div className="grilla" style={{ ["--cols" as string]: dias.length }}>
      <div className="grilla__head">
        <span className="grilla__esquina" />
        {dias.map((d) => {
          const ymd = toYmd(d);
          return (
            <div key={ymd} className={`grilla__dia${ymd === hoy ? " is-hoy" : ""}`}>
              {DIA_CORTO[d.getDay()]} <span className="grilla__num num">{d.getDate()}</span>
            </div>
          );
        })}
      </div>
      <div className="grilla__cuerpo" style={{ height: (HORA_FIN - HORA_INICIO) * ALTO_HORA }}>
        <div className="grilla__horas" aria-hidden="true">
          {horas.map((h) => (
            <span key={h} className="grilla__hora num" style={{ top: (h - HORA_INICIO) * ALTO_HORA }}>
              {h}:00
            </span>
          ))}
        </div>
        {dias.map((d) => {
          const ymd = toYmd(d);
          const eventos = ubicarEventos(porDia.get(ymd) ?? []);
          return (
            <div key={ymd} className={`grilla__col${ymd === hoy ? " is-hoy" : ""}`} role="group" aria-label={capitalize(d.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }))}>
              {eventos.map((ev) => (
                <div
                  key={ev.audiencia.id}
                  className="grilla__slot"
                  style={{
                    top: ev.top + 1,
                    height: ev.alto - 3,
                    left: `calc(${(100 / ev.carriles) * ev.carril}% + 3px)`,
                    width: `calc(${100 / ev.carriles}% - 6px)`,
                  }}
                >
                  <Evento a={ev.audiencia} onAbrir={onAbrir} compacto={ev.carriles > 2} />
                </div>
              ))}
              {ymd === hoy && lineaVisible && (
                <span className="grilla__ahora" style={{ top: (minutosAhora / 60) * ALTO_HORA }} aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function useAhora() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setAhora(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return ahora;
}

/** Vista Mes: grilla de 6 semanas con chips tintados. */
export function GrillaMes({
  dias,
  mes,
  audiencias,
  onAbrir,
  onDia,
}: {
  dias: Date[];
  mes: number;
  audiencias: Audiencia[];
  onAbrir: AbrirEvento;
  onDia: (d: Date) => void;
}) {
  const porDia = agruparPorDia(audiencias);
  const hoy = toYmd(new Date());
  return (
    <div className="mes">
      {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
        <div key={d} className="mes__dia-sem">
          {d}
        </div>
      ))}
      {dias.map((d) => {
        const ymd = toYmd(d);
        const lista = porDia.get(ymd) ?? [];
        return (
          <div key={ymd} className={`mes__celda${d.getMonth() !== mes ? " is-fuera" : ""}${ymd === hoy ? " is-hoy" : ""}`}>
            <button type="button" className="mes__num num" onClick={() => onDia(d)} aria-label={`Ver el ${d.getDate()} en vista Día`}>
              {d.getDate()}
            </button>
            <div className="mes__eventos">
              {lista.slice(0, 3).map((a) => (
                <Evento key={a.id} a={a} onAbrir={onAbrir} compacto />
              ))}
              {lista.length > 3 && (
                <button type="button" className="mes__mas" onClick={() => onDia(d)}>
                  +{lista.length - 3} más
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Vista Agenda: lista por día del mes. */
export function Agenda({ audiencias, onAbrir }: { audiencias: Audiencia[]; onAbrir: AbrirEvento }) {
  const porDia = [...agruparPorDia(audiencias).entries()].sort(([a], [b]) => a.localeCompare(b));
  if (porDia.length === 0)
    return (
      <EmptyState icon={CalendarDays} title="No hay audiencias este mes">
        Cambiá de mes con las flechas o agendá una con “Nueva audiencia”.
      </EmptyState>
    );
  return (
    <ol className="agenda">
      {porDia.map(([ymd, lista]) => {
        const d = new Date(`${ymd}T00:00:00`);
        return (
          <li key={ymd} className="agenda__dia">
            <h3 className="agenda__fecha">
              <span className="agenda__num num">{d.getDate()}</span>
              <span>{capitalize(d.toLocaleDateString("es-AR", { weekday: "long" }))}</span>
            </h3>
            <ul className="agenda__lista">
              {lista.map((a) => (
                <li key={a.id}>
                  <button type="button" className="agenda__item" onClick={(e) => onAbrir(a, e.currentTarget)}>
                    <span className="agenda__hora num">{fmtHora(a.hora)}</span>
                    <TipoChip nombre={a.tipoNombre} size="sm" />
                    <span className="agenda__caratula">{a.caratula ?? "Sin carpeta"}</span>
                    <span className="agenda__abogado">{nombreDe(a.abogadoEmail)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
