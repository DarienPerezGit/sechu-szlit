import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { etiquetaRango, mesCorto, moverCursor, rangoVista, type VistaCal } from "../lib/calendario";
import { fetchAudienciasRango, type Audiencia } from "../lib/domain";
import { capitalize, toYmd } from "../lib/format";
import { AudienciaForm } from "../components/AudienciaForm";
import { useCarpetas } from "../components/carpetas-context";
import { Button, IconButton, Segmented } from "../components/primitives";
import { ErrorBox, Loading, puedeReasignarAudiencia, useApp, useAsync } from "../components/ui";
import { CarpetaDetalle } from "./CarpetaDetalle";
import { EditarAudienciaModal, EventoPopover, VincularAudienciaModal } from "./calendario/EventoPopover";
import { Agenda, GrillaHoras, GrillaMes } from "./calendario/Grillas";
import { Calendarios, MiniMes, ProximasAudiencias } from "./calendario/PanelCalendario";

const VISTAS: { id: VistaCal; label: string }[] = [
  { id: "agenda", label: "Agenda" },
  { id: "dia", label: "Día" },
  { id: "semana", label: "Semana" },
  { id: "mes", label: "Mes" },
];

const sumarDias = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Arranca en un día hábil: si hoy es sábado o domingo, la semana que viene. */
function hoyHabil(): Date {
  const d = new Date();
  if (d.getDay() === 6) return sumarDias(d, 2);
  if (d.getDay() === 0) return sumarDias(d, 1);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function CalendarioView() {
  const app = useApp();
  const { equipo } = app;
  const { carpetas } = useCarpetas();
  const [vista, setVista] = useState<VistaCal>("semana");
  const [cursor, setCursor] = useState(hoyHabil);
  const [mesMini, setMesMini] = useState(() => new Date(cursor.getFullYear(), cursor.getMonth(), 1));
  const filtraPorAbogado = puedeReasignarAudiencia(app); // titular y asistente ven la agenda de todos
  const abogados = useMemo(() => equipo.filter((m) => m.rol === "abogado"), [equipo]);
  const [visibles, setVisibles] = useState<Set<string>>(() => new Set(abogados.map((m) => m.id)));

  const rango = useMemo(() => rangoVista(vista, cursor), [vista, cursor]);
  const audiencias = useAsync(() => fetchAudienciasRango(rango.desde, rango.hasta), [rango.desde, rango.hasta]);
  const hoy = toYmd(new Date());
  const enUnMes = toYmd(sumarDias(new Date(), 30));
  const proximas = useAsync(() => fetchAudienciasRango(hoy, enUnMes), [hoy, enUnMes]);
  const rangoMini = useMemo(() => rangoVista("mes", mesMini), [mesMini]);
  const mini = useAsync(() => fetchAudienciasRango(rangoMini.desde, rangoMini.hasta), [rangoMini.desde, rangoMini.hasta]);

  const [abierto, setAbierto] = useState<{ audiencia: Audiencia; anchor: HTMLElement } | null>(null);
  const [editando, setEditando] = useState<Audiencia | null>(null);
  const [vinculando, setVinculando] = useState<Audiencia | null>(null);
  const [nueva, setNueva] = useState(false);
  const [carpetaAbierta, setCarpetaAbierta] = useState<string | null>(null);

  const conocidos = useMemo(() => new Set(abogados.map((m) => m.id)), [abogados]);
  const filtrar = (lista: Audiencia[] | undefined) =>
    (lista ?? []).filter((a) => !filtraPorAbogado || !conocidos.has(a.abogadoId) || visibles.has(a.abogadoId));

  const recargar = () => {
    audiencias.reload();
    proximas.reload();
    mini.reload();
  };

  const irA = (d: Date) => {
    setCursor(d);
    setMesMini(new Date(d.getFullYear(), d.getMonth(), 1));
  };
  const mover = (delta: number) => irA(moverCursor(vista, cursor, delta));
  const verDia = (d: Date) => {
    // Desde el mes o el mini calendario, un sábado o domingo abre su semana.
    if (vista === "mes" || vista === "agenda") setVista(d.getDay() === 0 || d.getDay() === 6 ? "semana" : "dia");
    irA(d);
  };

  const abrirEvento = (audiencia: Audiencia, anchor: HTMLElement) => setAbierto({ audiencia, anchor });
  const titulo = capitalize(cursor.toLocaleDateString("es-AR", { month: "long", year: "numeric" }));
  const hoyD = new Date();
  const seleccion = new Set(vista === "mes" || vista === "agenda" ? [] : rango.dias.map(toYmd));
  const conAudiencias = new Set(filtrar(mini.data).map((a) => a.fecha));
  const unidad = vista === "dia" ? "día" : vista === "semana" ? "semana" : "mes";

  return (
    <section aria-label="Calendario" className="calendario">
      <div className="calendario__main">
        <div className="cal-card">
          <header className="cal-head">
            <div className="cal-head__fecha">
              <span className="fecha-badge" aria-hidden="true">
                <span className="fecha-badge__mes">{mesCorto(hoyD)}</span>
                <span className="fecha-badge__dia num">{hoyD.getDate()}</span>
              </span>
              <div>
                <h2 className="cal-head__titulo">{titulo}</h2>
                <p className="cal-head__rango num" aria-live="polite">
                  {etiquetaRango(rango.dias)}
                </p>
              </div>
            </div>
            <div className="cal-head__ctrl">
              <div className="btn-group-unido" role="group" aria-label="Navegar">
                <IconButton icon={ChevronLeft} variant="secondary" label={`${capitalize(unidad)} anterior`} onClick={() => mover(-1)} />
                <Button onClick={() => irA(hoyHabil())}>Hoy</Button>
                <IconButton icon={ChevronRight} variant="secondary" label={`${capitalize(unidad)} siguiente`} onClick={() => mover(1)} />
              </div>
              <Segmented label="Vista del calendario" items={VISTAS} value={vista} onChange={setVista} />
              <Button variant="primary" icon={Plus} onClick={() => setNueva(true)}>
                Nueva audiencia
              </Button>
            </div>
          </header>

          {audiencias.error ? <ErrorBox error={audiencias.error} onRetry={audiencias.reload} /> : null}
          {!audiencias.data && !audiencias.error && <Loading />}
          {audiencias.data && (
            <div className="cal-body" aria-busy={audiencias.loading}>
              {(vista === "semana" || vista === "dia") && (
                <GrillaHoras dias={rango.dias} audiencias={filtrar(audiencias.data)} onAbrir={abrirEvento} />
              )}
              {vista === "mes" && (
                <GrillaMes dias={rango.dias} mes={cursor.getMonth()} audiencias={filtrar(audiencias.data)} onAbrir={abrirEvento} onDia={verDia} />
              )}
              {vista === "agenda" && <Agenda audiencias={filtrar(audiencias.data)} onAbrir={abrirEvento} />}
            </div>
          )}
        </div>
      </div>

      <aside className="calendario__panel" aria-label="Panel del calendario">
        <MiniMes mes={mesMini} onMes={setMesMini} seleccion={seleccion} conAudiencias={conAudiencias} onDia={verDia} />
        <ProximasAudiencias audiencias={filtrar(proximas.data)} onAbrir={abrirEvento} />
        {filtraPorAbogado && abogados.length > 1 && <Calendarios abogados={abogados} visibles={visibles} onCambio={setVisibles} />}
      </aside>

      {abierto && (
        <EventoPopover
          audiencia={abierto.audiencia}
          anchor={abierto.anchor}
          onClose={() => setAbierto(null)}
          onVerCarpeta={(id) => {
            setAbierto(null);
            setCarpetaAbierta(id);
          }}
          onEditar={(a) => {
            setAbierto(null);
            setEditando(a);
          }}
          onVincular={(a) => {
            setAbierto(null);
            setVinculando(a);
          }}
        />
      )}
      {editando && (
        <EditarAudienciaModal
          audiencia={editando}
          onClose={() => setEditando(null)}
          onSaved={() => {
            setEditando(null);
            recargar();
          }}
        />
      )}
      {vinculando && (
        <VincularAudienciaModal
          audiencia={vinculando}
          onClose={() => setVinculando(null)}
          onSaved={() => {
            setVinculando(null);
            recargar();
          }}
        />
      )}
      {nueva && (
        <AudienciaForm
          fechaInicial={vista === "dia" ? toYmd(cursor) : undefined}
          carpetas={carpetas ?? []}
          onClose={() => setNueva(false)}
          onSaved={() => {
            setNueva(false);
            recargar();
          }}
        />
      )}
      {carpetaAbierta && (
        <CarpetaDetalle
          id={carpetaAbierta}
          onClose={() => {
            setCarpetaAbierta(null);
            recargar();
          }}
        />
      )}
    </section>
  );
}
