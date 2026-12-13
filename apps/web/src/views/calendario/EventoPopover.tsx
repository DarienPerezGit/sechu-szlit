import { useState } from "react";
import { Clock, FolderOpen, Link2, Pencil, StickyNote, User, X } from "lucide-react";
import { actualizarAudiencia, vincularAudiencia, type Audiencia, type CambiosAudiencia } from "../../lib/domain";
import { fmtDateLong, fmtHora } from "../../lib/format";
import { nombreDe } from "../../lib/persona";
import { codigoTipoAudiencia, etiquetaEstadoAudiencia, tonoEstadoAudiencia } from "../../lib/tonos";
import { useCarpetas } from "../../components/carpetas-context";
import { Button, Icon, IconButton, Pill, Popover, TipoChip } from "../../components/primitives";
import {
  Modal,
  errorMessage,
  puedeEditarAudiencia,
  puedeReasignarAudiencia,
  puedeVerCarpeta,
  useApp,
} from "../../components/ui";
import { CarpetaDetalle } from "../CarpetaDetalle";

/** Detalle de una audiencia en popover (ref. 3), con acciones según permisos. */
export function EventoPopover({
  audiencia: a,
  anchor,
  onClose,
  onVerCarpeta,
  onEditar,
  onVincular,
}: {
  audiencia: Audiencia;
  anchor: HTMLElement | null;
  onClose: () => void;
  onVerCarpeta: (carpetaId: string) => void;
  onEditar: (a: Audiencia) => void;
  onVincular: (a: Audiencia) => void;
}) {
  const app = useApp();
  const { equipo } = app;
  const pendiente = a.estado === "pendiente";
  const editable = pendiente && puedeEditarAudiencia(app, a);
  const abreCarpeta = a.carpetaId !== null && puedeVerCarpeta(app, { abogadoResponsableId: a.carpetaAbogadoResponsableId });
  const responsable = equipo.find((m) => m.id === a.carpetaAbogadoResponsableId);
  const tipo = codigoTipoAudiencia(a.tipoNombre);

  return (
    <Popover anchor={anchor} open onClose={onClose} placement="right-start" label="Detalle de la audiencia" className="evento-pop">
      <header className={`evento-pop__head tinte--${tipo}`}>
        <div className="evento-pop__titulo">
          <TipoChip nombre={a.tipoNombre} size="sm" />
          <Pill tono={tonoEstadoAudiencia(a.estado)} size="sm">
            {etiquetaEstadoAudiencia(a.estado)}
          </Pill>
        </div>
        <IconButton icon={X} label="Cerrar" size="sm" onClick={onClose} />
      </header>

      <dl className="evento-pop__datos">
        <Dato icon={Clock} etiqueta="Fecha y hora">
          <span className="num">
            {fmtDateLong(a.fecha)} · {fmtHora(a.hora)}
          </span>
        </Dato>
        <Dato icon={FolderOpen} etiqueta="Carpeta">
          {a.carpetaId ? (
            <span className="evento-pop__carpeta">
              {abreCarpeta ? (
                <button type="button" className="link" onClick={() => onVerCarpeta(a.carpetaId!)}>
                  {a.caratula}
                </button>
              ) : (
                <span>{a.caratula}</span>
              )}
              {a.expediente && <span className="num muted">{a.expediente}</span>}
              {!abreCarpeta && (
                // Quien cubre a un colega ve número y carátula, pero no abre la carpeta.
                <span className="muted">
                  Cubrís esta audiencia: la carpeta la lleva {responsable ? nombreDe(responsable.email) : "otro abogado"} y solo la abre
                  su responsable.
                </span>
              )}
            </span>
          ) : (
            <span className="muted">Sin carpeta: la fecha está bloqueada y se vincula después.</span>
          )}
        </Dato>
        <Dato icon={User} etiqueta="Asiste">
          {nombreDe(a.abogadoEmail)}
        </Dato>
        {a.linkReunion && (
          <Dato icon={Link2} etiqueta="Reunión">
            <a href={a.linkReunion} target="_blank" rel="noopener noreferrer" className="link">
              {a.linkReunion.replace(/^https?:\/\//, "").slice(0, 40)}
            </a>
          </Dato>
        )}
        {a.notasInternas && (
          <Dato icon={StickyNote} etiqueta="Notas">
            {a.notasInternas}
          </Dato>
        )}
      </dl>

      {(abreCarpeta || editable || !a.carpetaId) && (
        <footer className="evento-pop__acciones">
          {!a.carpetaId && (
            <Button size="sm" variant="primary" icon={Link2} onClick={() => onVincular(a)}>
              Vincular a carpeta
            </Button>
          )}
          {abreCarpeta && (
            <Button size="sm" icon={FolderOpen} onClick={() => onVerCarpeta(a.carpetaId!)}>
              Ver carpeta
            </Button>
          )}
          {editable && (
            <Button size="sm" icon={Pencil} onClick={() => onEditar(a)}>
              {puedeReasignarAudiencia(app) ? "Reprogramar o reasignar" : "Editar"}
            </Button>
          )}
        </footer>
      )}
    </Popover>
  );
}

function Dato({ icon, etiqueta, children }: { icon: typeof Clock; etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="dato">
      <dt>
        <Icon as={icon} />
        <span className="sr-only">{etiqueta}</span>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Reprogramar (fecha, hora, notas) y, para el titular y el asistente, reasignar a otro abogado. */
export function EditarAudienciaModal({ audiencia: a, onClose, onSaved }: { audiencia: Audiencia; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const { equipo, toast } = app;
  const reasignable = puedeReasignarAudiencia(app);
  const abogados = equipo.filter((m) => m.rol === "abogado");
  const [fecha, setFecha] = useState(a.fecha);
  const [hora, setHora] = useState(a.hora.slice(0, 5));
  const [abogadoId, setAbogadoId] = useState(a.abogadoId);
  const [notas, setNotas] = useState(a.notasInternas ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    const cambios: CambiosAudiencia = {};
    if (fecha !== a.fecha) cambios.fecha = fecha;
    if (hora !== a.hora.slice(0, 5)) cambios.hora = hora;
    if (reasignable && abogadoId !== a.abogadoId) cambios.abogadoId = abogadoId;
    if (notas !== (a.notasInternas ?? "")) cambios.notasInternas = notas || null;
    if (Object.keys(cambios).length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await actualizarAudiencia(a.id, cambios);
      toast(cambios.abogadoId ? "Audiencia reasignada" : "Audiencia actualizada");
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={reasignable ? "Reprogramar o reasignar" : "Reprogramar audiencia"}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={saving || !fecha || !hora} onClick={guardar}>
            {saving ? "Guardando…" : "Guardar cambios"}
          </Button>
        </>
      }
    >
      <div className="form">
        {error && <div className="notice notice--error">{error}</div>}
        <div className="form-grid">
          <div className="field">
            <label htmlFor="ed-fecha">Fecha</label>
            <input id="ed-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ed-hora">Hora</label>
            <input id="ed-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </div>
          {reasignable && (
            <div className="field">
              <label htmlFor="ed-abogado">Asiste</label>
              <select id="ed-abogado" value={abogadoId} onChange={(e) => setAbogadoId(e.target.value)}>
                {abogados.map((m) => (
                  <option key={m.id} value={m.id}>
                    {nombreDe(m.email)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor="ed-notas">Notas internas</label>
            <input id="ed-notas" type="text" value={notas} onChange={(e) => setNotas(e.target.value)} />
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** Vincula una audiencia "Sin carpeta" a la carpeta que corresponde. */
export function VincularAudienciaModal({ audiencia: a, onClose, onSaved }: { audiencia: Audiencia; onClose: () => void; onSaved: () => void }) {
  const { toast } = useApp();
  const { carpetas } = useCarpetas();
  const [carpetaId, setCarpetaId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function vincular() {
    setSaving(true);
    setError(null);
    try {
      await vincularAudiencia(a.id, carpetaId);
      toast("Audiencia vinculada a la carpeta");
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Vincular a carpeta"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!carpetaId || saving} onClick={vincular}>
            {saving ? "Vinculando…" : "Vincular"}
          </Button>
        </>
      }
    >
      <div className="form">
        <p className="muted num">
          {a.tipoNombre ?? "Audiencia"} del {fmtDateLong(a.fecha)} a las {fmtHora(a.hora)}, sin carpeta.
        </p>
        {error && <div className="notice notice--error">{error}</div>}
        <div className="field">
          <label htmlFor="vin-aud-carpeta">Carpeta</label>
          <select id="vin-aud-carpeta" value={carpetaId} onChange={(e) => setCarpetaId(e.target.value)}>
            <option value="">Elegí una carpeta…</option>
            {(carpetas ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.caratula} · {c.expediente}
              </option>
            ))}
          </select>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Popover de una audiencia más sus modales (editar, vincular) y el panel de la carpeta.
 * Lo usan el calendario y el inicio.
 */
export function InteraccionesAudiencia({
  abierto,
  onCerrar,
  onCambio,
}: {
  abierto: { audiencia: Audiencia; anchor: HTMLElement } | null;
  onCerrar: () => void;
  onCambio: () => void;
}) {
  const [editando, setEditando] = useState<Audiencia | null>(null);
  const [vinculando, setVinculando] = useState<Audiencia | null>(null);
  const [carpetaAbierta, setCarpetaAbierta] = useState<string | null>(null);
  return (
    <>
      {abierto && (
        <EventoPopover
          audiencia={abierto.audiencia}
          anchor={abierto.anchor}
          onClose={onCerrar}
          onVerCarpeta={(id) => {
            onCerrar();
            setCarpetaAbierta(id);
          }}
          onEditar={(a) => {
            onCerrar();
            setEditando(a);
          }}
          onVincular={(a) => {
            onCerrar();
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
            onCambio();
          }}
        />
      )}
      {vinculando && (
        <VincularAudienciaModal
          audiencia={vinculando}
          onClose={() => setVinculando(null)}
          onSaved={() => {
            setVinculando(null);
            onCambio();
          }}
        />
      )}
      {carpetaAbierta && (
        <CarpetaDetalle
          id={carpetaAbierta}
          onClose={() => {
            setCarpetaAbierta(null);
            onCambio();
          }}
        />
      )}
    </>
  );
}
