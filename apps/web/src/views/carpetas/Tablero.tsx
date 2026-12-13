import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowRightLeft, CalendarDays, Clock, ExternalLink, FileText, MoreVertical, PanelRight } from "lucide-react";
import { ApiError } from "../../lib/api";
import { actualizarCarpeta, fetchAudienciasDeCarpeta, fetchBitacora, type Audiencia, type Carpeta } from "../../lib/domain";
import { fmtHora } from "../../lib/format";
import { agruparPorColumna, columnasTablero, destinoValido, type Columna } from "../../lib/tablero";
import { esInminente } from "../../lib/tonos";
import { Avatar, Button, Caratula, EstadoPill, Icon, IconButton, MenuButton, type MenuItem } from "../../components/primitives";
import { Modal, errorMessage, puedeEditarCarpeta, useApp } from "../../components/ui";

/* ---------- Contadores de audiencias y actas por carpeta ---------- */

interface Conteo {
  audiencias: number;
  actas: number;
}
const cacheConteos = new Map<string, Conteo>();

/** Pide los contadores de a poco (4 en paralelo) y los guarda por carpeta y versión. */
function useConteos(carpetas: Carpeta[]) {
  const [, forzar] = useState(0);
  const claves = carpetas.map((c) => `${c.id}:${c.version}`).join(",");
  useEffect(() => {
    let vivo = true;
    const pendientes = carpetas.filter((c) => !cacheConteos.has(`${c.id}:${c.version}`));
    const trabajar = async () => {
      while (vivo && pendientes.length) {
        const c = pendientes.shift()!;
        try {
          const [aud, bit] = await Promise.all([fetchAudienciasDeCarpeta(c.id), fetchBitacora(c.id)]);
          cacheConteos.set(`${c.id}:${c.version}`, {
            audiencias: aud.length,
            actas: bit.filter((b) => b.accionRealizada === "acta_vinculada").length,
          });
          if (vivo) forzar((n) => n + 1);
        } catch {
          /* sin contador: la card lo omite */
        }
      }
    };
    void Promise.all([trabajar(), trabajar(), trabajar(), trabajar()]);
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claves]);
  return (c: Carpeta) => cacheConteos.get(`${c.id}:${c.version}`);
}

/* ---------- Arrastre ---------- */

interface Arrastre {
  carpeta: Carpeta;
  /** Posición del puntero y offset donde se agarró la card (se respeta al mover). */
  x: number;
  y: number;
  dx: number;
  dy: number;
  ancho: number;
  origen: DOMRect;
  columna: string | null;
}

const UMBRAL = 6;

export function Tablero({
  carpetas,
  proximas,
  onAbrir,
  onAbrirPagina,
  onMovida,
}: {
  carpetas: Carpeta[];
  proximas: Map<string, Audiencia>;
  onAbrir: (c: Carpeta) => void;
  onAbrirPagina: (c: Carpeta) => void;
  onMovida: () => void;
}) {
  const app = useApp();
  const { catalogos, equipo, toast } = app;
  const columnas = useMemo(() => columnasTablero(catalogos.sectores), [catalogos.sectores]);
  const grupos = useMemo(() => agruparPorColumna(carpetas, columnas), [carpetas, columnas]);
  const conteo = useConteos(carpetas);
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);
  const [confirmar, setConfirmar] = useState<{ carpeta: Carpeta; columna: Columna } | null>(null);
  const [moviendo, setMoviendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inicio = useRef<{ x: number; y: number; carpeta: Carpeta; el: HTMLElement; pointerId: number } | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const suprimirClick = useRef(false);
  const emailPorId = new Map(equipo.map((m) => [m.id, m.email]));
  const sectorPorId = new Map(catalogos.sectores.map((s) => [s.id, s]));
  const estadoPorId = new Map(catalogos.estadosCaso.map((e) => [e.id, e]));

  const columnaEn = (x: number, y: number): string | null => {
    const el = document.elementsFromPoint(x, y).find((n) => (n as HTMLElement).dataset?.col) as HTMLElement | undefined;
    return el?.dataset.col ?? null;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>, carpeta: Carpeta) => {
    // En pantallas táctiles se mueve con el menú "Mover a…": el arrastre competiría con el scroll.
    if (e.button !== 0 || e.pointerType === "touch" || !puedeEditarCarpeta(app, carpeta)) return;
    if ((e.target as HTMLElement).closest(".kitem__menu")) return;
    inicio.current = { x: e.clientX, y: e.clientY, carpeta, el: e.currentTarget, pointerId: e.pointerId };
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const ini = inicio.current;
      if (!ini) return;
      if (!arrastre) {
        if (Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < UMBRAL) return;
        const r = ini.el.getBoundingClientRect();
        ini.el.setPointerCapture?.(ini.pointerId);
        setArrastre({
          carpeta: ini.carpeta,
          x: e.clientX,
          y: e.clientY,
          dx: ini.x - r.left,
          dy: ini.y - r.top,
          ancho: r.width,
          origen: r,
          columna: columnaEn(e.clientX, e.clientY),
        });
        return;
      }
      // Seguimiento 1:1 con el puntero, directo sobre el transform (sin re-render por cuadro).
      if (ghost.current) {
        ghost.current.style.transform = `translate(${e.clientX - arrastre.dx}px, ${e.clientY - arrastre.dy}px)`;
      }
      const col = columnaEn(e.clientX, e.clientY);
      if (col !== arrastre.columna) setArrastre((a) => (a ? { ...a, columna: col, x: e.clientX, y: e.clientY } : a));
    };

    const onUp = (e: PointerEvent) => {
      const ini = inicio.current;
      inicio.current = null;
      if (!arrastre || !ini) return;
      suprimirClick.current = true;
      const destino = columnas.find((c) => c.clave === columnaEn(e.clientX, e.clientY));
      if (destino && destinoValido(arrastre.carpeta, destino)) {
        setArrastre(null);
        setConfirmar({ carpeta: arrastre.carpeta, columna: destino });
        return;
      }
      volverAlOrigen(arrastre);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [arrastre, columnas]);

  /** Si no se suelta en un destino válido, la card vuelve por el mismo camino. */
  function volverAlOrigen(a: Arrastre) {
    const el = ghost.current;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!el || reduce || !el.animate) {
      setArrastre(null);
      return;
    }
    const anim = el.animate([{ transform: el.style.transform }, { transform: `translate(${a.origen.left}px, ${a.origen.top}px)` }], {
      duration: 220,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
    anim.onfinish = () => setArrastre(null);
  }

  async function mover(carpeta: Carpeta, columna: Columna) {
    setMoviendo(true);
    setError(null);
    try {
      await actualizarCarpeta(carpeta.id, { version: carpeta.version, sectorActualId: columna.sectorId! });
      toast(`Carpeta movida a ${columna.titulo}`);
      setConfirmar(null);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? "Otra persona modificó esta carpeta mientras la movías. Recargamos el tablero para que veas cómo quedó."
          : errorMessage(err),
      );
    } finally {
      setMoviendo(false);
      onMovida();
    }
  }

  const menu = (c: Carpeta): MenuItem[] => {
    const items: MenuItem[] = [
      { label: "Abrir en panel", icon: PanelRight, onSelect: () => onAbrir(c) },
      { label: "Abrir en página completa", icon: ExternalLink, onSelect: () => onAbrirPagina(c) },
    ];
    if (puedeEditarCarpeta(app, c)) {
      for (const col of columnas.filter((col) => destinoValido(c, col))) {
        items.push({ label: `Mover a ${col.titulo}`, icon: ArrowRightLeft, onSelect: () => setConfirmar({ carpeta: c, columna: col }) });
      }
    }
    return items;
  };

  const renderCard = (c: Carpeta, comoGhost = false) => {
    const estado = estadoPorId.get(c.estadoCasoId);
    const prox = proximas.get(c.id);
    const n = conteo(c);
    const movible = puedeEditarCarpeta(app, c);
    const pronto = prox ? esInminente(prox.fecha, prox.hora) : false;
    const vertical = !columnas.find((col) => col.sectorId === c.sectorActualId);
    return (
      <div className={`kcard${movible ? " is-movible" : ""}${comoGhost ? " is-ghost" : ""}`}>
        <div className="kcard__top">
          <Caratula caratula={c.caratula} expediente={c.expediente} size="sm" />
          <EstadoPill codigo={estado?.codigo} nombre={estado?.nombre} size="sm" />
        </div>
        <p className="kcard__demandada">
          {c.demandada}
          {vertical && <> · {sectorPorId.get(c.sectorActualId)?.nombre}</>}
        </p>
        <div className="kcard__foot">
          <Avatar email={emailPorId.get(c.abogadoResponsableId)} size="sm" />
          <span className={`kcard__prox num${pronto ? " is-pronto" : ""}`} title={prox ? "Próxima audiencia" : undefined}>
            <Icon as={Clock} size={14} />
            {prox ? `${prox.fecha.slice(8, 10)}/${prox.fecha.slice(5, 7)} ${fmtHora(prox.hora)}` : "—"}
          </span>
          <span className="kcard__counters">
            <span className="kcard__counter num" title="Actas vinculadas">
              <Icon as={FileText} size={14} />
              {n ? n.actas : "–"}
              <span className="sr-only"> actas</span>
            </span>
            <span className="kcard__counter num" title="Audiencias">
              <Icon as={CalendarDays} size={14} />
              {n ? n.audiencias : "–"}
              <span className="sr-only"> audiencias</span>
            </span>
          </span>
        </div>
      </div>
    );
  };

  return (
    <>
      {error && (
        <div className="notice notice--warn" role="alert">
          {error}
        </div>
      )}
      <div className={`tablero${arrastre ? " is-dragging" : ""}`}>
        {columnas.map((col) => {
          const lista = grupos.get(col.clave) ?? [];
          const destino = arrastre && arrastre.columna === col.clave;
          const valido = arrastre ? destinoValido(arrastre.carpeta, col) : false;
          return (
            <section
              key={col.clave}
              className={`kcol kcol--${col.clave}${destino && valido ? " is-over" : ""}${arrastre && !valido ? " is-dimmed" : ""}`}
              data-col={col.clave}
              aria-label={`${col.titulo}: ${lista.length} carpetas`}
            >
              <header className="kcol__head">
                <h2 className="kcol__titulo">{col.titulo}</h2>
                <span className="kcol__count num">{lista.length}</span>
              </header>
              <ul className="kcol__lista">
                {lista.length === 0 && <li className="kcol__vacia">Sin carpetas</li>}
                {lista.map((c) => (
                  <li
                    key={c.id}
                    className={`kitem${arrastre?.carpeta.id === c.id ? " is-origen" : ""}`}
                    onPointerDown={(e) => onPointerDown(e, c)}
                  >
                    <button
                      type="button"
                      className="kitem__abrir"
                      aria-label={`${c.caratula}, expediente ${c.expediente}`}
                      onClick={() => {
                        if (suprimirClick.current) {
                          suprimirClick.current = false;
                          return;
                        }
                        onAbrir(c);
                      }}
                    />
                    {renderCard(c)}
                    <span className="kitem__menu">
                      <MenuButton
                        label={`Acciones de ${c.caratula}`}
                        items={menu(c)}
                        renderTrigger={(p) => <IconButton {...p} icon={MoreVertical} size="sm" label={`Acciones de ${c.caratula}`} />}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {arrastre && (
        <div
          ref={ghost}
          className="kghost"
          aria-hidden="true"
          style={{ width: arrastre.ancho, transform: `translate(${arrastre.x - arrastre.dx}px, ${arrastre.y - arrastre.dy}px)` }}
        >
          {renderCard(arrastre.carpeta, true)}
        </div>
      )}

      {confirmar && (
        <Modal
          title={`Mover a ${confirmar.columna.titulo}`}
          onClose={() => !moviendo && setConfirmar(null)}
          footer={
            <>
              <Button onClick={() => setConfirmar(null)} disabled={moviendo}>
                Cancelar
              </Button>
              <Button variant="primary" onClick={() => mover(confirmar.carpeta, confirmar.columna)} disabled={moviendo}>
                {moviendo ? "Moviendo…" : `Mover a ${confirmar.columna.titulo}`}
              </Button>
            </>
          }
        >
          <div className="form">
            <div className="form__contexto">
              <Caratula caratula={confirmar.carpeta.caratula} expediente={confirmar.carpeta.expediente} size="sm" />
            </div>
            <p>
              Pasa de <strong>{sectorPorId.get(confirmar.carpeta.sectorActualId)?.nombre}</strong> a{" "}
              <strong>{confirmar.columna.titulo}</strong>. Queda registrado en la bitácora.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
