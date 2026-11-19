import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronRight,
  ChevronsUpDown,
  FileText,
  FolderOpen,
  House,
  LogOut,
  Menu as MenuIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Scale,
  Search,
  Users,
  CircleCheck,
  type LucideIcon,
} from "lucide-react";
import type { MeUser } from "../App";
import { fetchCarpetas, fetchCatalogos, fetchEquipo, type Carpeta } from "../lib/domain";
import { nombreDe } from "../lib/persona";
import { hrefDe, navegar, useRuta, type Seccion } from "../lib/router";
import { SECTORES_PIPELINE } from "../lib/tonos";
import { ActasView } from "../views/ActasView";
import { CalendarioView } from "../views/CalendarioView";
import { CarpetaPagina } from "../views/CarpetaDetalle";
import { CarpetasView } from "../views/CarpetasView";
import { EquipoView } from "../views/EquipoView";
import { InicioView } from "../views/InicioView";
import { CarpetasContext } from "./carpetas-context";
import { CommandSearch } from "./CommandSearch";
import { NuevaCarpetaModal } from "./NuevaCarpetaModal";
import { Avatar, Button, Icon, IconButton, Kbd, MenuButton } from "./primitives";
import { AppContext, ErrorBox, Loading, PERFIL_LABEL, puedeCrearCarpeta, useAsync, useToast } from "./ui";

interface NavDef {
  id: Seccion;
  label: string;
  icon: LucideIcon;
  soloTitular?: boolean;
}

const NAV: NavDef[] = [
  { id: "inicio", label: "Inicio", icon: House },
  { id: "carpetas", label: "Carpetas", icon: FolderOpen },
  { id: "calendario", label: "Calendario", icon: CalendarDays },
  { id: "actas", label: "Actas", icon: FileText },
  // Equipo es la administración del estudio: solo para el titular.
  { id: "equipo", label: "Equipo", icon: Users, soloTitular: true },
];

const TITULOS: Record<Seccion, string> = {
  inicio: "Inicio",
  carpetas: "Carpetas",
  calendario: "Calendario",
  actas: "Actas",
  equipo: "Equipo",
};

const CLAVE_COLAPSADO = "sechub.sidebar.colapsado";

function leerColapsado(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_COLAPSADO) === "1";
  } catch {
    return false;
  }
}

export function Shell({ user, onLogout }: { user: MeUser; onLogout: () => void }) {
  const ruta = useRuta();
  const [toastMessage, toast] = useToast();
  const base = useAsync(() => Promise.all([fetchCatalogos(), fetchEquipo()]), []);
  const carpetas = useAsync(fetchCarpetas, []);
  const [colapsado, setColapsado] = useState(leerColapsado);
  const [drawer, setDrawer] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [creando, setCreando] = useState(false);

  const ctx = useMemo(
    () =>
      base.data
        ? { catalogos: base.data[0], equipo: base.data[1], userId: user.id, perfil: user.perfil, toast }
        : null,
    [base.data, user.id, user.perfil, toast],
  );
  const carpetasCtx = useMemo(
    () => ({ carpetas: carpetas.data, error: carpetas.error, cargando: carpetas.loading, recargar: carpetas.reload }),
    [carpetas.data, carpetas.error, carpetas.loading, carpetas.reload],
  );

  const seccion: Seccion = ruta.seccion === "equipo" && user.perfil !== "titular" ? "inicio" : ruta.seccion;

  useEffect(() => {
    try {
      window.localStorage.setItem(CLAVE_COLAPSADO, colapsado ? "1" : "0");
    } catch {
      /* sin almacenamiento: el sidebar arranca expandido */
    }
  }, [colapsado]);

  // Cerrar el drawer al navegar.
  useEffect(() => setDrawer(false), [ruta]);

  // Ctrl+K / ⌘K abre la búsqueda global.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setBuscando(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const abrirCarpeta = useCallback((c: Carpeta) => {
    setBuscando(false);
    navegar(hrefDe("carpetas", { abrir: c.id }));
  }, []);

  const puedeCrear = ctx ? puedeCrearCarpeta(ctx) : false;
  const sectorActivo = seccion === "carpetas" ? ruta.query.get("sector") : null;
  const sectorNombre = ctx?.catalogos.sectores.find((s) => s.codigo === sectorActivo)?.nombre;

  return (
    <div className={`app${colapsado ? " is-collapsed" : ""}${drawer ? " has-drawer" : ""}`}>
      <div className="drawer-scrim" onClick={() => setDrawer(false)} aria-hidden="true" />
      <aside className="sidebar" aria-label="Navegación principal">
        <div className="sidebar__brand">
          <span className="brand-mark" aria-hidden="true">
            <Icon as={Scale} size={18} />
          </span>
          <span className="brand-name">SECHUB · Estudio Szlit</span>
          <IconButton
            className="sidebar__collapse"
            icon={colapsado ? PanelLeftOpen : PanelLeftClose}
            iconSize={18}
            label={colapsado ? "Expandir menú" : "Colapsar menú"}
            onClick={() => setColapsado((c) => !c)}
          />
        </div>

        <nav className="sidebar__nav">
          <ul className="nav-list">
            {NAV.filter((n) => !n.soloTitular || user.perfil === "titular").map((n) => {
              const activo = seccion === n.id && !(n.id === "carpetas" && sectorActivo);
              return (
                <li key={n.id}>
                  <a
                    href={hrefDe(n.id)}
                    className={`nav-item${activo ? " is-active" : ""}`}
                    aria-current={activo ? "page" : undefined}
                    title={colapsado ? n.label : undefined}
                  >
                    <Icon as={n.icon} size={18} />
                    <span className="nav-item__label">{n.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>

          {ctx && (
            <SectoresNav
              sectores={ctx.catalogos.sectores}
              carpetas={carpetas.data}
              activo={sectorActivo}
              colapsado={colapsado}
            />
          )}
        </nav>

        <div className="sidebar__user">
          <MenuButton
            label="Cuenta"
            placement="bottom-start"
            items={[{ label: "Cerrar sesión", icon: LogOut, onSelect: onLogout }]}
            renderTrigger={(props) => (
              <button type="button" className="user-chip" {...props} aria-label={`Cuenta de ${user.email}`}>
                <Avatar email={user.email} />
                <span className="user-chip__text">
                  <span className="user-chip__name">{nombreDe(user.email)}</span>
                  <span className="user-chip__email">{user.email}</span>
                </span>
                <span className="perfil-badge">{user.perfil ? PERFIL_LABEL[user.perfil] : "Sin rol asignado"}</span>
                <Icon as={ChevronsUpDown} className="user-chip__chevron" />
              </button>
            )}
          />
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <IconButton className="topbar__menu" icon={MenuIcon} iconSize={20} label="Abrir menú" onClick={() => setDrawer(true)} />
          <button type="button" className="search-trigger" onClick={() => setBuscando(true)} aria-keyshortcuts="Control+K">
            <Icon as={Search} />
            <span className="search-trigger__text">
              <span className="hide-sm">Buscar carátula, expediente o demandada</span>
              <span className="show-sm">Buscar carpetas</span>
            </span>
            <span className="search-trigger__keys">
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>
          <div className="topbar__actions">
            {puedeCrear && (
              <Button variant="primary" icon={Plus} onClick={() => setCreando(true)}>
                <span className="hide-sm">Nueva carpeta</span>
                <span className="sr-only show-sm-sr">Nueva carpeta</span>
              </Button>
            )}
          </div>
        </header>

        <main className="page" id="contenido">
          {!(seccion === "carpetas" && ruta.carpetaId) && (
            <div className="page-header">
              <nav aria-label="Ruta" className="breadcrumb">
                <ol>
                  <li>
                    <a href={hrefDe("inicio")}>Estudio Szlit</a>
                  </li>
                  <li aria-hidden="true">
                    <Icon as={ChevronRight} size={14} />
                  </li>
                  {sectorNombre ? (
                    <>
                      <li>
                        <a href={hrefDe("carpetas")}>Carpetas</a>
                      </li>
                      <li aria-hidden="true">
                        <Icon as={ChevronRight} size={14} />
                      </li>
                      <li aria-current="page">{sectorNombre}</li>
                    </>
                  ) : (
                    <li aria-current="page">{TITULOS[seccion]}</li>
                  )}
                </ol>
              </nav>
              <h1 className="page-title">{sectorNombre ?? TITULOS[seccion]}</h1>
            </div>
          )}

          {base.error ? <ErrorBox error={base.error} onRetry={base.reload} /> : null}
          {!ctx && !base.error && <Loading />}
          {ctx && (
            <AppContext.Provider value={ctx}>
              <CarpetasContext.Provider value={carpetasCtx}>
                {seccion === "inicio" && <InicioView />}
                {seccion === "carpetas" && ruta.carpetaId && <CarpetaPagina key={ruta.carpetaId} id={ruta.carpetaId} />}
                {seccion === "carpetas" && !ruta.carpetaId && (
                  <CarpetasView
                    key={["responsable", "estado", "vista"].map((k) => ruta.query.get(k)).join("|")}
                    sectorCodigo={sectorActivo}
                    abrirId={ruta.query.get("abrir")}
                    inicial={{
                      responsable: ruta.query.get("responsable"),
                      estado: ruta.query.get("estado"),
                      vista: ruta.query.get("vista"),
                    }}
                  />
                )}
                {seccion === "calendario" && <CalendarioView />}
                {seccion === "actas" && <ActasView />}
                {seccion === "equipo" && user.perfil === "titular" && <EquipoView />}

                {buscando && (
                  <CommandSearch carpetas={carpetas.data ?? []} onClose={() => setBuscando(false)} onElegir={abrirCarpeta} />
                )}
                {creando && (
                  <NuevaCarpetaModal
                    onClose={() => setCreando(false)}
                    onCreated={(c) => {
                      setCreando(false);
                      carpetas.reload();
                      navegar(hrefDe("carpetas", { abrir: c.id }));
                    }}
                  />
                )}
              </CarpetasContext.Provider>
            </AppContext.Provider>
          )}
        </main>
      </div>

      {toastMessage && (
        <div className="toast" role="status">
          <Icon as={CircleCheck} />
          {toastMessage}
        </div>
      )}
    </div>
  );
}

function SectoresNav({
  sectores,
  carpetas,
  activo,
  colapsado,
}: {
  sectores: { id: number; codigo: string; nombre: string; ordenPipeline: number | null }[];
  carpetas: Carpeta[] | undefined;
  activo: string | null;
  colapsado: boolean;
}) {
  // Pipeline en orden y después los verticales.
  const ordenados = [...sectores].sort((a, b) => {
    const ia = SECTORES_PIPELINE.indexOf(a.codigo as (typeof SECTORES_PIPELINE)[number]);
    const ib = SECTORES_PIPELINE.indexOf(b.codigo as (typeof SECTORES_PIPELINE)[number]);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  if (colapsado) return null;
  return (
    <div className="nav-section">
      <p className="nav-section__label" id="nav-sectores">
        Sectores
      </p>
      <ul className="nav-list" aria-labelledby="nav-sectores">
        {ordenados.map((s) => {
          const total = carpetas?.filter((c) => c.sectorActualId === s.id).length;
          const esActivo = activo === s.codigo;
          return (
            <li key={s.id}>
              <a
                href={hrefDe("carpetas", { sector: s.codigo })}
                className={`nav-item nav-item--sub${esActivo ? " is-active" : ""}`}
                aria-current={esActivo ? "page" : undefined}
              >
                <span className="nav-item__label">{s.nombre}</span>
                {total !== undefined && <span className="nav-item__count num">{total}</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
