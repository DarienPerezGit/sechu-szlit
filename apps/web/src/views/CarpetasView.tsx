import { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, Check, ChevronDown, FolderOpen, KanbanSquare, List, UserRoundCog } from "lucide-react";
import { ApiError } from "../lib/api";
import {
  ETIQUETA_ORDEN,
  ETIQUETA_VISTA,
  FILTROS_VACIOS,
  contarFiltros,
  contarPorEstado,
  filtrar,
  filtrarSinEstado,
  ordenar,
  paginar,
  POR_PAGINA,
  proximaAudienciaPorCarpeta,
  vistasDisponibles,
  type Filtros,
  type Orden,
} from "../lib/carpetas-lista";
import { actualizarCarpeta, fetchAudienciasRango, type Carpeta } from "../lib/domain";
import { toYmd } from "../lib/format";
import { nombreDe } from "../lib/persona";
import { hrefDe, navegar } from "../lib/router";
import { useCarpetas } from "../components/carpetas-context";
import { Button, EmptyState, Icon, MenuButton, Segmented, Tabs } from "../components/primitives";
import { ErrorBox, Loading, errorMessage, useApp, useAsync } from "../components/ui";
import { CarpetaDetalle } from "./CarpetaDetalle";
import { CarpetasTabla, Paginacion } from "./carpetas/CarpetasTabla";
import { FiltrosChips, FiltrosPopover } from "./carpetas/FiltrosPopover";
import { Tablero } from "./carpetas/Tablero";

type Modo = "lista" | "tablero";
const CLAVE_MODO = "sechub.carpetas.modo";
function leerModo(): Modo {
  try {
    return window.localStorage.getItem(CLAVE_MODO) === "tablero" ? "tablero" : "lista";
  } catch {
    return "lista";
  }
}

const sumarDias = (base: Date, dias: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + dias);

/**
 * Audiencias pendientes de los próximos 60 días: de acá sale la "próxima audiencia" de cada carpeta.
 * La API acepta rangos de hasta 62 días.
 */
export function useProximasAudiencias() {
  const hoy = new Date();
  const desde = toYmd(hoy);
  const hasta = toYmd(sumarDias(hoy, 60));
  const res = useAsync(() => fetchAudienciasRango(desde, hasta), [desde, hasta]);
  const proximas = useMemo(() => proximaAudienciaPorCarpeta(res.data ?? []), [res.data]);
  return { proximas, audiencias: res.data, reload: res.reload };
}

export function CarpetasView({
  sectorCodigo = null,
  abrirId = null,
  inicial,
}: {
  sectorCodigo?: string | null;
  abrirId?: string | null;
  /** Filtros que llegan por URL desde el inicio: ?responsable=<id>&estado=<codigo>&vista=semana */
  inicial?: { responsable?: string | null; estado?: string | null; vista?: string | null };
}) {
  const app = useApp();
  const { catalogos, perfil, userId } = app;
  const { carpetas, error, cargando, recargar } = useCarpetas();
  const { proximas, reload: recargarAudiencias } = useProximasAudiencias();

  const sectorId = catalogos.sectores.find((s) => s.codigo === sectorCodigo)?.id ?? null;
  const [filtrosLocales, setFiltrosLocales] = useState<Omit<Filtros, "sectorId">>(() => ({
    ...FILTROS_VACIOS,
    responsableId: inicial?.responsable ?? null,
    estadoId: catalogos.estadosCaso.find((e) => e.codigo === inicial?.estado)?.id ?? null,
    vista: inicial?.vista === "semana" || inicial?.vista === "mias" ? inicial.vista : "todas",
  }));
  const filtros: Filtros = { ...filtrosLocales, sectorId };
  const [orden, setOrden] = useState<Orden>("modificacion");
  const [pagina, setPagina] = useState(1);
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [modo, setModoState] = useState<Modo>(leerModo);
  const setModo = (m: Modo) => {
    setModoState(m);
    try {
      window.localStorage.setItem(CLAVE_MODO, m);
    } catch {
      /* preferencia no persistida */
    }
  };
  const [abierta, setAbierta] = useState<string | null>(abrirId);
  useEffect(() => setAbierta(abrirId), [abrirId]);

  const cambiarFiltros = (cambios: Partial<Filtros>) => {
    const { sectorId: nuevoSector, ...resto } = cambios;
    if (nuevoSector !== undefined) {
      const codigo = catalogos.sectores.find((s) => s.id === nuevoSector)?.codigo;
      navegar(hrefDe("carpetas", { sector: codigo }));
    }
    if (Object.keys(resto).length) setFiltrosLocales((f) => ({ ...f, ...resto }));
    setPagina(1);
  };

  const vistas = vistasDisponibles(perfil);
  const base = useMemo(
    () => filtrarSinEstado(carpetas ?? [], filtros, proximas, userId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [carpetas, filtros.vista, filtros.responsableId, filtros.sectorId, filtros.audienciaAntesDe, proximas, userId],
  );
  const conteo = useMemo(() => contarPorEstado(base), [base]);
  const lista = useMemo(
    () => ordenar(filtrar(carpetas ?? [], filtros, proximas, userId), orden, proximas),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, filtros.estadoId, orden],
  );
  const pag = paginar(lista, pagina);

  const estadoTabs = [
    { id: "todos", label: "Todas", count: base.length },
    ...catalogos.estadosCaso.map((e) => ({ id: String(e.id), label: e.nombre, count: conteo.get(e.id) ?? 0 })),
  ];

  const abrir = (c: Carpeta) => setAbierta(c.id);
  const abrirPagina = (c: Carpeta) => navegar(hrefDe("carpetas", {}, c.id));
  const hayFiltros = contarFiltros(filtros) > 0 || filtros.vista !== "todas" || filtros.estadoId !== null;

  return (
    <section aria-label="Lista de carpetas" className="carpetas">
      <Tabs
        label="Estado del caso"
        items={estadoTabs}
        value={filtros.estadoId ? String(filtros.estadoId) : "todos"}
        onChange={(id) => cambiarFiltros({ estadoId: id === "todos" ? null : Number(id) })}
      />

      <div className="toolbar">
        <div className="toolbar__start">
          {vistas.length > 0 && (
            <Tabs
              label="Vistas guardadas"
              variant="quiet"
              items={vistas.map((v) => ({ id: v, label: ETIQUETA_VISTA[v] }))}
              value={filtros.vista}
              onChange={(v) => cambiarFiltros({ vista: v })}
            />
          )}
          <FiltrosPopover filtros={filtros} onChange={cambiarFiltros} />
        </div>
        <div className="toolbar__end">
          <Segmented
            label="Vista"
            value={modo}
            onChange={setModo}
            items={[
              { id: "lista", label: <><Icon as={List} label="Lista" /></> },
              { id: "tablero", label: <><Icon as={KanbanSquare} label="Tablero" /></> },
            ]}
          />
          <span className="toolbar__label hide-sm">Ordenar por</span>
          <MenuButton
            label="Ordenar por"
            items={(Object.keys(ETIQUETA_ORDEN) as Orden[]).map((o) => ({
              label: ETIQUETA_ORDEN[o],
              icon: o === orden ? Check : undefined,
              onSelect: () => setOrden(o),
            }))}
            renderTrigger={(p) => (
              <Button {...p} size="sm" iconEnd={ChevronDown} aria-label={`Ordenar por: ${ETIQUETA_ORDEN[orden]}`}>
                <span className="show-sm" aria-hidden="true">
                  <ArrowUpDown size={16} strokeWidth={1.5} />
                </span>
                <span className="hide-sm">{ETIQUETA_ORDEN[orden]}</span>
              </Button>
            )}
          />
        </div>
      </div>
      <FiltrosChips filtros={filtros} onChange={cambiarFiltros} />

      {modo === "lista" && perfil === "titular" && seleccion.size > 0 && (
        <BarraMasiva
          ids={[...seleccion]}
          carpetas={carpetas ?? []}
          onCancelar={() => setSeleccion(new Set())}
          onListo={() => {
            setSeleccion(new Set());
            recargar();
          }}
        />
      )}

      {cargando && !carpetas && <Loading />}
      {error ? <ErrorBox error={error} onRetry={recargar} /> : null}

      {carpetas && lista.length === 0 && (
        <div className="table-card">
          {carpetas.length === 0 ? (
            <EmptyState icon={FolderOpen} title={perfil === "abogado" ? "No tenés carpetas asignadas" : "Todavía no hay carpetas"}>
              {perfil === "abogado"
                ? "Creá una con “Nueva carpeta” o pedile al titular que te asigne una."
                : perfil === "asistente"
                  ? "Cuando un abogado abra una carpeta, la vas a ver acá."
                  : "Creá la primera con “Nueva carpeta”."}
            </EmptyState>
          ) : (
            <EmptyState
              icon={FolderOpen}
              title="Ninguna carpeta coincide con los filtros"
              action={
                hayFiltros && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setFiltrosLocales(FILTROS_VACIOS);
                      if (sectorCodigo) navegar(hrefDe("carpetas"));
                    }}
                  >
                    Limpiar filtros
                  </Button>
                )
              }
            >
              Probá con otro estado o quitá alguno de los filtros activos.
            </EmptyState>
          )}
        </div>
      )}

      {lista.length > 0 && modo === "tablero" && (
        <Tablero
          carpetas={lista}
          proximas={proximas}
          onAbrir={abrir}
          onAbrirPagina={abrirPagina}
          onMovida={() => {
            recargar();
            recargarAudiencias();
          }}
        />
      )}

      {lista.length > 0 && modo === "lista" && (
        <>
          <CarpetasTabla
            carpetas={pag.items}
            proximas={proximas}
            seleccion={perfil === "titular" ? seleccion : null}
            onSeleccion={setSeleccion}
            acciones={{ abrir, abrirPagina }}
          />
          <Paginacion
            pagina={pag.pagina}
            paginas={pag.paginas}
            total={lista.length}
            desde={(pag.pagina - 1) * POR_PAGINA + 1}
            hasta={(pag.pagina - 1) * POR_PAGINA + pag.items.length}
            onPagina={setPagina}
          />
        </>
      )}

      {abierta && (
        <CarpetaDetalle
          id={abierta}
          onClose={() => {
            setAbierta(null);
            recargar();
            recargarAudiencias();
            if (abrirId) navegar(hrefDe("carpetas", { sector: sectorCodigo ?? undefined }));
          }}
        />
      )}
    </section>
  );
}

/** Acciones masivas del titular: reasignar responsable a varias carpetas. */
function BarraMasiva({
  ids,
  carpetas,
  onCancelar,
  onListo,
}: {
  ids: string[];
  carpetas: Carpeta[];
  onCancelar: () => void;
  onListo: () => void;
}) {
  const { equipo, toast } = useApp();
  const abogados = equipo.filter((m) => m.rol === "abogado");
  const [destino, setDestino] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reasignar() {
    setGuardando(true);
    setError(null);
    let ok = 0;
    let conflictos = 0;
    let otroError: unknown = null;
    for (const id of ids) {
      const c = carpetas.find((x) => x.id === id);
      if (!c || c.abogadoResponsableId === destino) continue;
      try {
        await actualizarCarpeta(id, { version: c.version, abogadoResponsableId: destino });
        ok += 1;
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) conflictos += 1;
        else otroError = err;
      }
    }
    setGuardando(false);
    const nombre = nombreDe(equipo.find((m) => m.id === destino)?.email);
    if (conflictos || otroError) {
      setError(
        [
          ok ? `${ok} reasignada${ok === 1 ? "" : "s"} a ${nombre}.` : null,
          conflictos ? `${conflictos} cambió mientras tanto y quedó como estaba; revisala y probá de nuevo.` : null,
          otroError ? errorMessage(otroError) : null,
        ]
          .filter(Boolean)
          .join(" "),
      );
      return;
    }
    toast(`${ok} carpeta${ok === 1 ? "" : "s"} reasignada${ok === 1 ? "" : "s"} a ${nombre}`);
    onListo();
  }

  return (
    <div className="bulk-bar" role="region" aria-label="Acciones sobre la selección">
      <span className="bulk-bar__count num">
        {ids.length} seleccionada{ids.length === 1 ? "" : "s"}
      </span>
      <label className="sr-only" htmlFor="bulk-destino">
        Reasignar responsable a
      </label>
      <select id="bulk-destino" value={destino} onChange={(e) => setDestino(e.target.value)}>
        <option value="">Reasignar responsable a…</option>
        {abogados.map((m) => (
          <option key={m.id} value={m.id}>
            {nombreDe(m.email)}
          </option>
        ))}
      </select>
      <Button size="sm" variant="primary" icon={UserRoundCog} disabled={!destino || guardando} onClick={reasignar}>
        {guardando ? "Reasignando…" : "Reasignar"}
      </Button>
      <Button size="sm" variant="ghost" onClick={onCancelar}>
        Cancelar
      </Button>
      {error && (
        <p className="bulk-bar__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
