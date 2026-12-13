import { useMemo, useState } from "react";
import { ArrowLeft, CalendarPlus, FileText, History, Maximize2 } from "lucide-react";
import { ApiError } from "../lib/api";
import { proximaAudienciaPorCarpeta } from "../lib/carpetas-lista";
import { ETIQUETA_EVENTO, ETIQUETA_TIPO_ACTA, describirEvento, tiempoRelativo } from "../lib/bitacora";
import {
  actualizarCarpeta,
  fetchAudienciasDeCarpeta,
  fetchBitacora,
  fetchCarpeta,
  type Audiencia,
  type BitacoraEntry,
  type Carpeta,
} from "../lib/domain";
import { fmtDate, fmtDateTime, fmtHora } from "../lib/format";
import { nombreDe } from "../lib/persona";
import { hrefDe, navegar } from "../lib/router";
import { etiquetaEstadoAudiencia, tonoEstadoAudiencia, tonoTipoActa } from "../lib/tonos";
import { AudienciaForm } from "../components/AudienciaForm";
import { useCarpetas } from "../components/carpetas-context";
import {
  Avatar,
  Button,
  Caratula,
  EmptyState,
  EstadoPill,
  Icon,
  IconButton,
  Persona,
  Pill,
  SectorChip,
  SidePanel,
  Tabs,
  TipoChip,
} from "../components/primitives";
import {
  ErrorBox,
  Loading,
  errorMessage,
  puedeEditarCarpeta,
  puedeReasignarCarpeta,
  puedeTrabajarEnCarpeta,
  useApp,
  useAsync,
} from "../components/ui";

type Pestana = "resumen" | "audiencias" | "actas" | "bitacora";

/** Carga y edición compartidas por el panel lateral y la página completa. */
function useCarpetaDetalle(id: string) {
  const carpeta = useAsync(() => fetchCarpeta(id), [id]);
  const audiencias = useAsync(() => fetchAudienciasDeCarpeta(id), [id]);
  const bitacora = useAsync(() => fetchBitacora(id), [id]);
  const recargar = () => {
    carpeta.reload();
    audiencias.reload();
    bitacora.reload();
  };
  return { carpeta, audiencias, bitacora, recargar };
}

/** Detalle en panel lateral (side peek) desde la lista, el tablero, el calendario o el inicio. */
export function CarpetaDetalle({ id, onClose }: { id: string; onClose: () => void }) {
  const d = useCarpetaDetalle(id);
  const c = d.carpeta.data;
  return (
    <SidePanel
      title={c ? <Caratula caratula={c.caratula} expediente={c.expediente} size="lg" /> : "Carpeta"}
      onClose={onClose}
      width="lg"
      actions={
        <IconButton
          icon={Maximize2}
          label="Abrir en página completa"
          onClick={() => navegar(hrefDe("carpetas", {}, id))}
        />
      }
    >
      <DetalleContenido detalle={d} />
    </SidePanel>
  );
}

/** Detalle en página completa: #/carpetas/<id>. */
export function CarpetaPagina({ id }: { id: string }) {
  const d = useCarpetaDetalle(id);
  const c = d.carpeta.data;
  return (
    <article className="carpeta-pagina" aria-label="Carpeta">
      <a className="volver" href={hrefDe("carpetas")}>
        <Icon as={ArrowLeft} />
        Volver a Carpetas
      </a>
      <header className="carpeta-pagina__head">
        {c ? (
          <h1 className="carpeta-pagina__titulo">
            <Caratula caratula={c.caratula} expediente={c.expediente} size="lg" />
          </h1>
        ) : (
          <h1 className="page-title">Carpeta</h1>
        )}
      </header>
      <DetalleContenido detalle={d} />
    </article>
  );
}

function DetalleContenido({ detalle }: { detalle: ReturnType<typeof useCarpetaDetalle> }) {
  const app = useApp();
  const { catalogos, equipo } = app;
  const { recargar: recargarLista } = useCarpetas();
  const { carpeta, audiencias, bitacora, recargar } = detalle;
  const [pestana, setPestana] = useState<Pestana>("resumen");
  const c = carpeta.data;

  const actas = useMemo(() => (bitacora.data ?? []).filter((b) => b.accionRealizada === "acta_vinculada"), [bitacora.data]);

  if (carpeta.error) return <ErrorBox error={carpeta.error} onRetry={carpeta.reload} />;
  if (!c) return <Loading />;

  const estado = catalogos.estadosCaso.find((e) => e.id === c.estadoCasoId);
  const sector = catalogos.sectores.find((s) => s.id === c.sectorActualId);
  const responsable = equipo.find((m) => m.id === c.abogadoResponsableId);

  return (
    <div className="detalle">
      <div className="detalle__meta">
        <EstadoPill codigo={estado?.codigo} nombre={estado?.nombre} />
        <SectorChip nombre={sector?.nombre} />
        <span className="detalle__sep" aria-hidden="true">
          ·
        </span>
        <span className="detalle__cargo">
          a cargo de <Persona email={responsable?.email} />
        </span>
      </div>

      <Tabs
        label="Secciones de la carpeta"
        value={pestana}
        onChange={setPestana}
        items={[
          { id: "resumen", label: "Resumen" },
          { id: "audiencias", label: "Audiencias", count: audiencias.data?.length },
          { id: "actas", label: "Actas", count: actas.length },
          {
            id: "bitacora",
            label: (
              <>
                <Icon as={History} />
                Bitácora
              </>
            ),
          },
        ]}
      />

      <div className="detalle__panel" role="tabpanel">
        {pestana === "resumen" && (
          <Resumen
            carpeta={c}
            proxima={proximaAudienciaPorCarpeta(audiencias.data ?? []).get(c.id)}
            onCambio={() => {
              recargar();
              recargarLista();
            }}
          />
        )}
        {pestana === "audiencias" && (
          <AudienciasCarpeta carpeta={c} audiencias={audiencias.data} error={audiencias.error} onCambio={recargar} />
        )}
        {pestana === "actas" && <ActasCarpeta actas={actas} cargando={!bitacora.data} />}
        {pestana === "bitacora" &&
          (bitacora.error ? <ErrorBox error={bitacora.error} onRetry={bitacora.reload} /> : <Historial entradas={bitacora.data} />)}
      </div>
    </div>
  );
}

function Resumen({ carpeta: c, proxima, onCambio }: { carpeta: Carpeta; proxima: Audiencia | undefined; onCambio: () => void }) {
  const app = useApp();
  const { catalogos, equipo, toast } = app;
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const editable = puedeEditarCarpeta(app, c);
  const responsable = equipo.find((m) => m.id === c.abogadoResponsableId);
  const estado = catalogos.estadosCaso.find((e) => e.id === c.estadoCasoId);
  const sector = catalogos.sectores.find((s) => s.id === c.sectorActualId);

  async function cambiar(campo: "estadoCasoId" | "sectorActualId" | "abogadoResponsableId", valor: number | string) {
    setGuardando(true);
    setAviso(null);
    try {
      await actualizarCarpeta(c.id, { version: c.version, [campo]: valor });
      toast(
        campo === "estadoCasoId"
          ? "Estado actualizado"
          : campo === "sectorActualId"
            ? "Carpeta movida de sector"
            : "Carpeta reasignada",
      );
    } catch (err) {
      setAviso(
        err instanceof ApiError && err.status === 409
          ? "Otra persona modificó esta carpeta. Se recargaron los datos."
          : errorMessage(err),
      );
    } finally {
      setGuardando(false);
      onCambio();
    }
  }

  return (
    <div className="resumen">
      {aviso && (
        <div className="notice notice--warn" role="alert">
          {aviso}
        </div>
      )}

      {editable ? (
        <div className="form-grid">
          <div className="field">
            <label htmlFor="det-estado">Estado del caso</label>
            <select id="det-estado" disabled={guardando} value={c.estadoCasoId} onChange={(e) => cambiar("estadoCasoId", Number(e.target.value))}>
              {catalogos.estadosCaso.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="det-sector">Sector actual</label>
            <select id="det-sector" disabled={guardando} value={c.sectorActualId} onChange={(e) => cambiar("sectorActualId", Number(e.target.value))}>
              {catalogos.sectores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </div>
          {puedeReasignarCarpeta(app) && (
            <div className="field">
              <label htmlFor="det-responsable">Reasignar responsable</label>
              <select
                id="det-responsable"
                disabled={guardando}
                value={c.abogadoResponsableId}
                onChange={(e) => cambiar("abogadoResponsableId", e.target.value)}
              >
                {equipo
                  .filter((m) => m.rol === "abogado")
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {nombreDe(m.email)}
                      {m.esTitular ? " (titular)" : ""}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>
      ) : (
        // Sin permiso de edición: el dato va como texto con contexto, nunca como select bloqueado.
        <p className="resumen__contexto">
          {responsable?.esTitular
            ? `El estado y el sector los cambia ${nombreDe(responsable.email)}, titular del estudio.`
            : `El estado y el sector los cambia ${nombreDe(responsable?.email)} o el titular del estudio.`}
        </p>
      )}

      <dl className="dl">
        {!editable && (
          <>
            <dt>Estado</dt>
            <dd>
              <EstadoPill codigo={estado?.codigo} nombre={estado?.nombre} />
            </dd>
            <dt>Sector</dt>
            <dd>{sector?.nombre ?? "—"}</dd>
          </>
        )}
        <dt>Expediente</dt>
        <dd className="num">{c.expediente}</dd>
        <dt>Demandada</dt>
        <dd>{c.demandada}</dd>
        <dt>Responsable</dt>
        <dd>
          <Persona email={responsable?.email} sufijo={responsable?.esTitular ? "· titular" : undefined} />
        </dd>
        <dt>Próxima audiencia</dt>
        <dd className="num">
          {proxima ? (
            <>
              {fmtDate(proxima.fecha)} · {fmtHora(proxima.hora)} <TipoChip nombre={proxima.tipoNombre} size="sm" />
            </>
          ) : (
            <span className="muted">Sin audiencias pendientes</span>
          )}
        </dd>
        <dt>Alta</dt>
        <dd className="num">{fmtDate(c.createdAt.slice(0, 10))}</dd>
        <dt>Última modificación</dt>
        <dd className="num">{fmtDateTime(c.updatedAt)}</dd>
        <dt>Versión</dt>
        <dd className="num" title="Sube con cada cambio; evita que dos personas se pisen">
          {c.version}
        </dd>
      </dl>
    </div>
  );
}

function AudienciasCarpeta({
  carpeta,
  audiencias,
  error,
  onCambio,
}: {
  carpeta: Carpeta;
  audiencias: Audiencia[] | undefined;
  error: unknown;
  onCambio: () => void;
}) {
  const app = useApp();
  const [agendando, setAgendando] = useState(false);
  const puedeAgendar = puedeTrabajarEnCarpeta(app, carpeta);

  return (
    <div className="lista-detalle">
      {puedeAgendar && (
        <div className="lista-detalle__acciones">
          <Button size="sm" icon={CalendarPlus} onClick={() => setAgendando(true)}>
            Agendar próxima audiencia
          </Button>
        </div>
      )}
      {error ? <ErrorBox error={error} /> : null}
      {!audiencias && !error && <Loading />}
      {audiencias?.length === 0 && (
        <EmptyState title="Sin audiencias agendadas">
          {puedeAgendar ? "Agendá la primera con “Agendar próxima audiencia”." : "Todavía no hay audiencias para esta carpeta."}
        </EmptyState>
      )}
      <ol className="items">
        {audiencias?.map((a) => (
          <li key={a.id} className="item">
            <span className="fecha-bloque num" aria-hidden="true">
              <span className="fecha-bloque__mes">
                {new Date(`${a.fecha}T00:00:00`).toLocaleDateString("es-AR", { month: "short" }).replace(".", "")}
              </span>
              <span className="fecha-bloque__dia">{Number(a.fecha.slice(8, 10))}</span>
            </span>
            <span className="item__cuerpo">
              <span className="item__linea">
                <strong className="num">
                  {fmtDate(a.fecha)} · {fmtHora(a.hora)}
                </strong>
                <TipoChip nombre={a.tipoNombre} size="sm" />
                <Pill tono={tonoEstadoAudiencia(a.estado)} size="sm">
                  {etiquetaEstadoAudiencia(a.estado)}
                </Pill>
              </span>
              <span className="item__meta">
                Asiste <Persona email={a.abogadoEmail} />
              </span>
              {a.notasInternas && <span className="item__notas">{a.notasInternas}</span>}
            </span>
          </li>
        ))}
      </ol>
      {agendando && (
        <AudienciaForm
          carpeta={carpeta}
          onClose={() => setAgendando(false)}
          onSaved={() => {
            setAgendando(false);
            onCambio();
          }}
        />
      )}
    </div>
  );
}

function ActasCarpeta({ actas, cargando }: { actas: BitacoraEntry[]; cargando: boolean }) {
  if (cargando) return <Loading />;
  if (actas.length === 0)
    return (
      <EmptyState icon={FileText} title="Sin actas vinculadas">
        Las actas del SECLO se vinculan desde la sección Actas y quedan registradas acá.
      </EmptyState>
    );
  return (
    <ol className="items">
      {actas.map((b) => {
        const tipo = typeof b.metadata?.tipo_acta === "string" ? b.metadata.tipo_acta : "";
        const ev = describirEvento(b);
        return (
          <li key={b.id} className="item">
            <span className="item__icono" aria-hidden="true">
              <Icon as={FileText} />
            </span>
            <span className="item__cuerpo">
              <span className="item__linea">
                <Pill tono={tonoTipoActa(tipo)} size="sm">
                  {ETIQUETA_TIPO_ACTA[tipo] ?? "Acta"}
                </Pill>
                <span className="num muted" title={fmtDateTime(b.fecha)}>
                  {fmtDate(b.fecha.slice(0, 10))}
                </span>
              </span>
              <span className="item__meta">
                Vinculada por {nombreDe(b.usuarioEmail)}
                {ev.detalle && <> · {ev.detalle}</>}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Historial de la bitácora inmutable. */
export function Historial({ entradas }: { entradas: BitacoraEntry[] | undefined }) {
  if (!entradas) return <Loading />;
  if (entradas.length === 0) return <EmptyState icon={History} title="Sin movimientos registrados" />;
  return (
    <ol className="timeline">
      {entradas.map((b) => {
        const ev = describirEvento(b);
        return (
          <li key={b.id} className="timeline__item">
            <Avatar email={b.usuarioEmail} size="sm" />
            <span className="timeline__cuerpo">
              <span>
                <strong>{b.usuarioEmail ? nombreDe(b.usuarioEmail) : "Sistema"}</strong> {ev.accion}
                {ev.detalle && <span className="muted"> · {ev.detalle}</span>}
              </span>
              <span className="timeline__meta">
                <span className={`evento-chip evento-chip--${ev.tipo}`}>{ETIQUETA_EVENTO[ev.tipo]}</span>
                <time className="num" dateTime={b.fecha} title={fmtDateTime(b.fecha)}>
                  {tiempoRelativo(b.fecha)}
                </time>
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
