import { useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, FileText, History, Link2 } from "lucide-react";
import { ETIQUETA_EVENTO, describirEvento, tiempoRelativo, type TipoEvento } from "../lib/bitacora";
import { finDeSemana, proximaAudienciaPorCarpeta } from "../lib/carpetas-lista";
import { fetchActasHuerfanas, fetchAudienciasRango, fetchBitacora, type Audiencia, type BitacoraEntry, type Carpeta } from "../lib/domain";
import { capitalize, fmtDate, fmtDateTime, fmtHora, toYmd } from "../lib/format";
import { apellidoCaratula, nombreDe } from "../lib/persona";
import { hrefDe, navegar } from "../lib/router";
import { codigoTipoAudiencia, esInminente } from "../lib/tonos";
import { useCarpetas } from "../components/carpetas-context";
import { Avatar, Button, Caratula, EmptyState, Icon, MenuButton, Persona } from "../components/primitives";
import { ErrorBox, Loading, useApp, useAsync } from "../components/ui";
import { CarpetaDetalle } from "./CarpetaDetalle";
import { InteraccionesAudiencia } from "./calendario/EventoPopover";

/** Días sin cambios a partir de los cuales una carpeta en trámite merece revisión. */
export const DIAS_SIN_MOVIMIENTO = 15;
/** El feed lee la bitácora de las carpetas modificadas más recientemente (no hay bitácora global en la API). */
const CARPETAS_EN_FEED = 15;

const sumarDias = (base: Date, dias: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + dias);

export interface EventoFeed extends BitacoraEntry {
  carpeta: Carpeta;
}

/** Mezcla las bitácoras de varias carpetas, de la más nueva a la más vieja. */
export function armarFeed(carpetas: Carpeta[], bitacoras: BitacoraEntry[][], limite = 40): EventoFeed[] {
  return bitacoras
    .flatMap((lista, i) => lista.map((b) => ({ ...b, carpeta: carpetas[i] })))
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, limite);
}

/** Carpetas en trámite sin cambios hace más de N días, la más quieta primero. */
export function carpetasQuietas(carpetas: Carpeta[], enTramiteId: number | undefined, dias: number, hoy = new Date()): Carpeta[] {
  const limite = sumarDias(hoy, -dias).toISOString();
  return carpetas
    .filter((c) => c.estadoCasoId === enTramiteId && c.updatedAt < limite)
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
}

type FiltroFeed = "todo" | TipoEvento;
const ETIQUETA_FILTRO: Record<FiltroFeed, string> = {
  todo: "Toda la actividad",
  acta: "Actas",
  audiencia: "Audiencias",
  carpeta: "Cambios en carpetas",
  alta: "Altas",
};

/**
 * Bandeja de trabajo por perfil:
 * - Titular: carga por abogado, carpetas quietas y la actividad del estudio.
 * - Abogado: sus carpetas con audiencia esta semana y la actividad sobre ellas.
 * - Asistente: actas sin vincular, la agenda de todos y la actividad general.
 */
export function InicioView() {
  const { perfil, catalogos } = useApp();
  const { carpetas, error: errorCarpetas, recargar } = useCarpetas();
  const hoy = new Date();
  const desde = toYmd(hoy);
  const hasta = toYmd(sumarDias(hoy, 7));
  const semana = useAsync(() => fetchAudienciasRango(desde, hasta), [desde, hasta]);
  const actas = useAsync(() => (perfil === "asistente" ? fetchActasHuerfanas() : Promise.resolve([])), [perfil]);

  const recientes = useMemo(
    () => [...(carpetas ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, CARPETAS_EN_FEED),
    [carpetas],
  );
  const claveFeed = recientes.map((c) => `${c.id}:${c.version}`).join(",");
  const feed = useAsync(
    async () => (recientes.length ? armarFeed(recientes, await Promise.all(recientes.map((c) => fetchBitacora(c.id)))) : []),
    [claveFeed],
  );

  const [abierta, setAbierta] = useState<string | null>(null);
  const [evento, setEvento] = useState<{ audiencia: Audiencia; anchor: HTMLElement } | null>(null);
  const enTramiteId = catalogos.estadosCaso.find((e) => e.codigo === "en_tramite")?.id;
  const recargarTodo = () => {
    recargar();
    semana.reload();
    feed.reload();
  };

  const error = errorCarpetas ?? semana.error ?? actas.error;

  return (
    <section aria-label="Inicio" className="inicio">
      {error ? <ErrorBox error={error} onRetry={recargarTodo} /> : null}

      <div className="inicio__main">
        {perfil === "titular" && carpetas && <ResumenTitular carpetas={carpetas} enTramiteId={enTramiteId} onAbrir={setAbierta} />}
        {perfil === "abogado" && carpetas && semana.data && (
          <ResumenAbogado carpetas={carpetas} semana={semana.data} onAbrir={setAbierta} />
        )}
        {perfil === "asistente" && actas.data && <ResumenAsistente actasPendientes={actas.data.length} />}

        <Feed eventos={feed.data} error={feed.error} onAbrir={setAbierta} />
      </div>

      <aside className="inicio__panel" aria-label="Próximas audiencias">
        <AgendaSemana audiencias={semana.data} onAbrir={(audiencia, anchor) => setEvento({ audiencia, anchor })} />
      </aside>

      <InteraccionesAudiencia abierto={evento} onCerrar={() => setEvento(null)} onCambio={recargarTodo} />
      {abierta && (
        <CarpetaDetalle
          id={abierta}
          onClose={() => {
            setAbierta(null);
            recargarTodo();
          }}
        />
      )}
    </section>
  );
}

/* ---------- Resumen por perfil ---------- */

function ResumenTitular({ carpetas, enTramiteId, onAbrir }: { carpetas: Carpeta[]; enTramiteId: number | undefined; onAbrir: (id: string) => void }) {
  const { equipo } = useApp();
  const quietas = carpetasQuietas(carpetas, enTramiteId, DIAS_SIN_MOVIMIENTO);
  const carga = equipo
    .filter((m) => m.rol === "abogado")
    .map((m) => ({ abogado: m, enTramite: carpetas.filter((c) => c.abogadoResponsableId === m.id && c.estadoCasoId === enTramiteId).length }))
    .sort((a, b) => b.enTramite - a.enTramite);

  return (
    <div className="resumen-grid">
      <section className="tarjeta" aria-labelledby="t-carga">
        <header className="tarjeta__head">
          <h2 className="tarjeta__titulo" id="t-carga">
            Carpetas en trámite por abogado
          </h2>
        </header>
        <ul className="carga">
          {carga.map(({ abogado, enTramite }) => (
            <li key={abogado.id}>
              <a className="carga__fila" href={hrefDe("carpetas", { responsable: abogado.id, estado: "en_tramite" })}>
                <Persona email={abogado.email} sufijo={abogado.esTitular ? "· titular" : undefined} />
                <span className="carga__num num">{enTramite}</span>
                <Icon as={ArrowRight} className="carga__flecha" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="tarjeta" aria-labelledby="t-quietas">
        <header className="tarjeta__head">
          <h2 className="tarjeta__titulo" id="t-quietas">
            Sin movimiento hace más de {DIAS_SIN_MOVIMIENTO} días
          </h2>
          <span className={`tarjeta__cifra num${quietas.length ? " is-alerta" : ""}`}>{quietas.length}</span>
        </header>
        {quietas.length === 0 ? (
          <p className="tarjeta__vacio">Todas las carpetas en trámite tuvieron cambios en los últimos {DIAS_SIN_MOVIMIENTO} días.</p>
        ) : (
          <ul className="lista-compacta">
            {quietas.slice(0, 4).map((c) => (
              <li key={c.id}>
                <button type="button" className="lista-compacta__item" onClick={() => onAbrir(c.id)}>
                  <Caratula caratula={c.caratula} expediente={c.expediente} size="sm" />
                  <span className="lista-compacta__meta num">desde el {fmtDate(c.updatedAt.slice(0, 10))}</span>
                </button>
              </li>
            ))}
            {quietas.length > 4 && <li className="lista-compacta__mas">y {quietas.length - 4} más</li>}
          </ul>
        )}
      </section>
    </div>
  );
}

function ResumenAbogado({ carpetas, semana, onAbrir }: { carpetas: Carpeta[]; semana: Audiencia[]; onAbrir: (id: string) => void }) {
  const fin = finDeSemana();
  const proximas = proximaAudienciaPorCarpeta(semana);
  const conAudiencia = carpetas
    .filter((c) => {
      const a = proximas.get(c.id);
      return a && a.fecha <= fin;
    })
    .sort((a, b) => (proximas.get(a.id)!.fecha + proximas.get(a.id)!.hora).localeCompare(proximas.get(b.id)!.fecha + proximas.get(b.id)!.hora));

  return (
    <section className="tarjeta" aria-labelledby="t-mias">
      <header className="tarjeta__head">
        <h2 className="tarjeta__titulo" id="t-mias">
          Mis carpetas con audiencia esta semana
        </h2>
        <span className="tarjeta__cifra num">{conAudiencia.length}</span>
      </header>
      {conAudiencia.length === 0 ? (
        <p className="tarjeta__vacio">No tenés audiencias en lo que queda de la semana.</p>
      ) : (
        <ul className="lista-compacta">
          {conAudiencia.map((c) => {
            const a = proximas.get(c.id)!;
            const pronto = esInminente(a.fecha, a.hora);
            return (
              <li key={c.id}>
                <button type="button" className="lista-compacta__item" onClick={() => onAbrir(c.id)}>
                  <Caratula caratula={c.caratula} expediente={c.expediente} size="sm" />
                  <span className={`lista-compacta__meta num${pronto ? " is-pronto" : ""}`}>
                    {capitalize(new Date(`${a.fecha}T00:00:00`).toLocaleDateString("es-AR", { weekday: "short", day: "numeric" }).replace(".", ""))} ·{" "}
                    {fmtHora(a.hora)}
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

function ResumenAsistente({ actasPendientes }: { actasPendientes: number }) {
  return (
    <section className={`tarjeta tarjeta--accion${actasPendientes ? " is-alerta" : ""}`} aria-labelledby="t-actas">
      <div className="tarjeta__icono" aria-hidden="true">
        <Icon as={FileText} size={20} />
      </div>
      <div className="tarjeta__cuerpo">
        <h2 className="tarjeta__titulo" id="t-actas">
          Actas sin vincular
        </h2>
        <p className="tarjeta__texto">
          {actasPendientes === 0
            ? "No hay actas esperando carpeta."
            : `${actasPendientes === 1 ? "Hay 1 acta" : `Hay ${actasPendientes} actas`} del SECLO esperando su carpeta.`}
        </p>
      </div>
      <span className="tarjeta__cifra num">{actasPendientes}</span>
      {actasPendientes > 0 && (
        <Button variant="primary" icon={Link2} onClick={() => navegar(hrefDe("actas"))}>
          Vincular
        </Button>
      )}
    </section>
  );
}

/* ---------- Feed de actividad (ref. 2) ---------- */

function Feed({ eventos, error, onAbrir }: { eventos: EventoFeed[] | undefined; error: unknown; onAbrir: (id: string) => void }) {
  const [filtro, setFiltro] = useState<FiltroFeed>("todo");
  const lista = (eventos ?? []).filter((e) => filtro === "todo" || describirEvento(e).tipo === filtro);

  return (
    <section className="feed" aria-labelledby="feed-titulo">
      <header className="feed__head">
        <h2 className="feed__titulo" id="feed-titulo">
          Actividad
        </h2>
        <div className="feed__filtro">
          <span className="feed__mostrar">Mostrar:</span>
          <MenuButton
            label="Mostrar"
            items={(Object.keys(ETIQUETA_FILTRO) as FiltroFeed[]).map((f) => ({
              label: ETIQUETA_FILTRO[f],
              icon: f === filtro ? Check : undefined,
              onSelect: () => setFiltro(f),
            }))}
            renderTrigger={(p) => (
              <button type="button" className="feed__trigger" {...p}>
                {ETIQUETA_FILTRO[filtro]}
                <Icon as={ChevronDown} />
              </button>
            )}
          />
        </div>
      </header>

      {error ? <ErrorBox error={error} /> : null}
      {!eventos && !error && <Loading />}
      {eventos && lista.length === 0 && (
        <EmptyState icon={History} title={filtro === "todo" ? "Sin actividad todavía" : "Nada de este tipo por ahora"}>
          Los cambios en carpetas, audiencias y actas van a aparecer acá.
        </EmptyState>
      )}
      <ol className="feed__lista">
        {lista.map((e) => {
          const ev = describirEvento(e);
          return (
            <li key={e.id} className="feed__item">
              <Avatar email={e.usuarioEmail} />
              <div className="feed__cuerpo">
                <p className="feed__frase">
                  <strong>{e.usuarioEmail ? nombreDe(e.usuarioEmail) : "Sistema"}</strong> {ev.accion}
                  {ev.detalle && <span className="muted"> · {ev.detalle}</span>}
                </p>
                <p className="feed__meta">
                  <button type="button" className="link" onClick={() => onAbrir(e.carpeta.id)}>
                    {e.carpeta.caratula}
                  </button>
                  <span className={`evento-chip evento-chip--${ev.tipo}`}>{ETIQUETA_EVENTO[ev.tipo]}</span>
                </p>
              </div>
              <time className="feed__tiempo num" dateTime={e.fecha} title={fmtDateTime(e.fecha)}>
                {tiempoRelativo(e.fecha)}
              </time>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ---------- Próximas audiencias: hoy y los próximos 7 días ---------- */

function AgendaSemana({ audiencias, onAbrir }: { audiencias: Audiencia[] | undefined; onAbrir: (a: Audiencia, anchor: HTMLElement) => void }) {
  const hoy = toYmd(new Date());
  const manana = toYmd(sumarDias(new Date(), 1));
  const pendientes = (audiencias ?? []).filter((a) => a.estado === "pendiente").sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const porDia = new Map<string, Audiencia[]>();
  for (const a of pendientes) porDia.set(a.fecha, [...(porDia.get(a.fecha) ?? []), a]);
  const etiqueta = (ymd: string) =>
    ymd === hoy
      ? "Hoy"
      : ymd === manana
        ? "Mañana"
        : capitalize(new Date(`${ymd}T00:00:00`).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "short" }).replace(".", ""));

  return (
    <section className="panel-seccion agenda-semana">
      <div className="panel-seccion__head">
        <h2 className="panel-seccion__titulo">Próximas audiencias</h2>
        <a className="link link--sutil" href={hrefDe("calendario")}>
          Ver calendario
        </a>
      </div>
      {!audiencias && <Loading />}
      {audiencias && porDia.size === 0 && <p className="panel-seccion__vacio">No hay audiencias en los próximos 7 días.</p>}
      {[...porDia.entries()].map(([ymd, lista]) => (
        <div key={ymd} className="agenda-semana__dia">
          <h3 className="agenda-semana__fecha">{etiqueta(ymd)}</h3>
          <ul className="proximas">
            {lista.map((a) => (
              <li key={a.id}>
                <button type="button" className="proxima" onClick={(e) => onAbrir(a, e.currentTarget)}>
                  <span className={`proxima__barra tinte--${codigoTipoAudiencia(a.tipoNombre)}`} aria-hidden="true" />
                  <span className="proxima__texto">
                    <span className="proxima__titulo">
                      {a.tipoNombre ?? "Audiencia"} · {apellidoCaratula(a.caratula)}
                    </span>
                    <span className={`proxima__meta num${esInminente(a.fecha, a.hora) ? " is-pronto" : ""}`}>
                      {fmtHora(a.hora)} · {nombreDe(a.abogadoEmail)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
