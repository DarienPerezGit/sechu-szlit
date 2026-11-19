import { useEffect, useMemo, useState, type FormEvent } from "react";
import { FileText, Link2, Plus, Search } from "lucide-react";
import { ETIQUETA_TIPO_ACTA } from "../lib/bitacora";
import {
  crearActa,
  fetchActasHuerfanas,
  fetchAudienciasDeCarpeta,
  vincularActa,
  type Acta,
  type Audiencia,
  type Carpeta,
} from "../lib/domain";
import { fmtDate, fmtHora, toYmd } from "../lib/format";
import { tonoTipoActa } from "../lib/tonos";
import { useCarpetas } from "../components/carpetas-context";
import { Button, Caratula, EmptyState, Icon, Pill, SidePanel, Tabs, TipoChip } from "../components/primitives";
import { ErrorBox, Loading, Modal, errorMessage, useApp, useAsync } from "../components/ui";
import { CarpetaDetalle } from "./CarpetaDetalle";

/** Efecto sobre la carpeta según el tipo de acta (espejo de acta-linking en la API). */
const EFECTO_POR_TIPO: Record<string, string> = {
  acuerdo: "La carpeta pasará a Conciliado",
  desistimiento: "La carpeta pasará a Desestimado",
};

const normalizar = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** La carpeta cuyo expediente coincide con el del acta va primero. */
export function ordenarParaVincular(carpetas: Carpeta[], expediente: string | null, texto: string): { lista: Carpeta[]; sugerida: Carpeta | undefined } {
  const sugerida = expediente ? carpetas.find((c) => normalizar(c.expediente) === normalizar(expediente)) : undefined;
  const q = normalizar(texto);
  const filtradas = carpetas.filter(
    (c) => !q || [c.caratula, c.expediente, c.demandada].some((campo) => normalizar(campo).includes(q)),
  );
  const lista = sugerida && filtradas.includes(sugerida) ? [sugerida, ...filtradas.filter((c) => c !== sugerida)] : filtradas;
  return { lista, sugerida };
}

export function ActasView() {
  const { catalogos } = useApp();
  const actas = useAsync(fetchActasHuerfanas, []);
  const [cargando, setCargando] = useState(false);
  const [vinculando, setVinculando] = useState<Acta | null>(null);
  const [carpetaAbierta, setCarpetaAbierta] = useState<string | null>(null);
  const tipoPorId = useMemo(() => new Map(catalogos.tiposActa.map((t) => [t.id, t])), [catalogos]);

  const total = actas.data?.length;

  return (
    <section aria-label="Actas" className="actas">
      <div className="toolbar toolbar--tabs">
        <Tabs label="Actas" items={[{ id: "sin", label: "Sin vincular", count: total }]} value="sin" onChange={() => {}} />
        <Button size="sm" icon={Plus} onClick={() => setCargando(true)}>
          Cargar acta
        </Button>
      </div>
      <p className="ayuda">Al vincular un acta, el caso se actualiza solo: estado, audiencia y bitácora.</p>

      {actas.loading && !actas.data && <Loading />}
      {actas.error ? <ErrorBox error={actas.error} onRetry={actas.reload} /> : null}
      {actas.data?.length === 0 && (
        <div className="table-card">
          <EmptyState icon={FileText} title="No hay actas por vincular">
            Cuando llegue un acta del SECLO, cargala con “Cargar acta” y vinculala a su carpeta.
          </EmptyState>
        </div>
      )}

      {actas.data && actas.data.length > 0 && (
        <>
          <div className="table-card">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Fecha del acta</th>
                  <th scope="col">Expediente SECLO</th>
                  <th scope="col">Resultado</th>
                  <th scope="col">Conciliador</th>
                  <th scope="col">Carpeta vinculada</th>
                  <th scope="col">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {actas.data.map((acta) => {
                  const tipo = tipoPorId.get(acta.tipoActaId);
                  return (
                    <tr key={acta.id} onClick={() => setVinculando(acta)} className="fila-acta">
                      <td className="num">{fmtDate(acta.fecha)}</td>
                      <td className="num">{acta.expediente ?? "Sin número"}</td>
                      <td>
                        <Pill tono={tonoTipoActa(tipo?.codigo)}>{ETIQUETA_TIPO_ACTA[tipo?.codigo ?? ""] ?? tipo?.nombre ?? "Acta"}</Pill>
                      </td>
                      <td className="muted">{acta.conciliadorNombre ?? "—"}</td>
                      <td className="muted">—</td>
                      <td className="col-accion" onClick={(e) => e.stopPropagation()}>
                        <Button size="sm" variant="primary" icon={Link2} onClick={() => setVinculando(acta)}>
                          Vincular a carpeta
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="carpeta-cards" aria-label="Actas sin vincular">
            {actas.data.map((acta) => {
              const tipo = tipoPorId.get(acta.tipoActaId);
              return (
                <li key={acta.id}>
                  <div className="carpeta-card acta-card">
                    <span className="carpeta-card__top">
                      <span className="caratula">
                        <span className="caratula__titulo num">{acta.expediente ?? "Sin número"}</span>
                        <span className="caratula__expte num">
                          {fmtDate(acta.fecha)}
                          {acta.conciliadorNombre && ` · ${acta.conciliadorNombre}`}
                        </span>
                      </span>
                      <Pill tono={tonoTipoActa(tipo?.codigo)} size="sm">
                        {ETIQUETA_TIPO_ACTA[tipo?.codigo ?? ""] ?? tipo?.nombre ?? "Acta"}
                      </Pill>
                    </span>
                    <Button size="sm" variant="primary" icon={Link2} onClick={() => setVinculando(acta)}>
                      Vincular a carpeta
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {cargando && (
        <NuevaActaModal
          onClose={() => setCargando(false)}
          onSaved={() => {
            setCargando(false);
            actas.reload();
          }}
        />
      )}
      {vinculando && (
        <VincularActaPanel
          acta={vinculando}
          tipoCodigo={tipoPorId.get(vinculando.tipoActaId)?.codigo}
          onClose={() => setVinculando(null)}
          onLinked={(carpetaId) => {
            setVinculando(null);
            actas.reload();
            setCarpetaAbierta(carpetaId);
          }}
        />
      )}
      {carpetaAbierta && <CarpetaDetalle id={carpetaAbierta} onClose={() => setCarpetaAbierta(null)} />}
    </section>
  );
}

/** Panel lateral para vincular: buscador de carpetas con la coincidencia por expediente primero. */
function VincularActaPanel({
  acta,
  tipoCodigo,
  onClose,
  onLinked,
}: {
  acta: Acta;
  tipoCodigo: string | undefined;
  onClose: () => void;
  onLinked: (carpetaId: string) => void;
}) {
  const { toast } = useApp();
  const { carpetas, recargar } = useCarpetas();
  const [texto, setTexto] = useState("");
  const { lista, sugerida } = useMemo(() => ordenarParaVincular(carpetas ?? [], acta.expediente, texto), [carpetas, acta.expediente, texto]);
  const [carpetaId, setCarpetaId] = useState(sugerida?.id ?? "");
  const [audiencias, setAudiencias] = useState<Audiencia[] | null>(null);
  const [audienciaId, setAudienciaId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const efecto = EFECTO_POR_TIPO[tipoCodigo ?? ""];

  // Si la lista de carpetas llega después de abrir el panel, preselecciona la sugerida.
  useEffect(() => {
    if (!carpetaId && sugerida) setCarpetaId(sugerida.id);
  }, [sugerida, carpetaId]);

  useEffect(() => {
    setAudiencias(null);
    setAudienciaId("");
    if (!carpetaId) return;
    let alive = true;
    fetchAudienciasDeCarpeta(carpetaId).then(
      (list) => {
        if (!alive) return;
        const pendientes = list.filter((a) => a.estado === "pendiente");
        setAudiencias(pendientes);
        if (pendientes.length === 1) setAudienciaId(pendientes[0].id);
      },
      (err) => alive && setError(errorMessage(err)),
    );
    return () => {
      alive = false;
    };
  }, [carpetaId]);

  async function confirmar() {
    setSaving(true);
    setError(null);
    try {
      await vincularActa(acta.id, carpetaId, audienciaId);
      toast(efecto ? `Acta vinculada · ${efecto.replace("pasará", "pasó").replace("La carpeta", "la carpeta")}` : "Acta vinculada · carpeta actualizada");
      recargar();
      onLinked(carpetaId);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <SidePanel
      title="Vincular acta a carpeta"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Link2} disabled={!carpetaId || !audienciaId || saving} onClick={confirmar}>
            {saving ? "Vinculando…" : "Vincular"}
          </Button>
        </>
      }
    >
      <div className="vincular">
        <div className="vincular__acta">
          <Pill tono={tonoTipoActa(tipoCodigo)}>{ETIQUETA_TIPO_ACTA[tipoCodigo ?? ""] ?? "Acta"}</Pill>
          <span className="num">Expte. {acta.expediente ?? "sin número"}</span>
          {acta.fecha && <span className="num muted">· {fmtDate(acta.fecha)}</span>}
        </div>

        {/* El efecto se anuncia antes de confirmar. */}
        <div className="notice notice--info" role="status">
          <span>
            {efecto ? <strong>{efecto}</strong> : <strong>La carpeta queda En trámite</strong>} y la audiencia elegida, a
            <strong> Realizada</strong>. Queda registrado en la bitácora.
          </span>
        </div>

        {error && <div className="notice notice--error">{error}</div>}

        <fieldset className="vincular__grupo">
          <legend className="field__label">Carpeta</legend>
          <div className="buscador">
            <Icon as={Search} />
            <input
              type="search"
              aria-label="Buscar carpeta por carátula, expediente o demandada"
              placeholder="Buscar por carátula, expediente o demandada"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
          </div>
          <ul className="opciones" role="radiogroup" aria-label="Carpetas">
            {lista.length === 0 && <li className="opciones__vacio">Ninguna carpeta coincide con “{texto}”.</li>}
            {lista.slice(0, 30).map((c) => (
              <li key={c.id}>
                <label className={`opcion${c.id === carpetaId ? " is-sel" : ""}`}>
                  <input type="radio" name="carpeta" value={c.id} checked={c.id === carpetaId} onChange={() => setCarpetaId(c.id)} />
                  <Caratula caratula={c.caratula} expediente={c.expediente} size="sm" />
                  {c === sugerida && <span className="badge-sugerida">sugerida por expediente</span>}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        {carpetaId && (
          <fieldset className="vincular__grupo">
            <legend className="field__label">Audiencia que cierra el acta</legend>
            {audiencias === null ? (
              <Loading label="Buscando audiencias pendientes…" />
            ) : audiencias.length === 0 ? (
              <div className="notice notice--warn">Esta carpeta no tiene audiencias pendientes. Agendá una desde la carpeta para poder vincular.</div>
            ) : (
              <ul className="opciones" role="radiogroup" aria-label="Audiencias pendientes">
                {audiencias.map((a) => (
                  <li key={a.id}>
                    <label className={`opcion${a.id === audienciaId ? " is-sel" : ""}`}>
                      <input type="radio" name="audiencia" value={a.id} checked={a.id === audienciaId} onChange={() => setAudienciaId(a.id)} />
                      <span className="num">
                        {fmtDate(a.fecha)} · {fmtHora(a.hora)}
                      </span>
                      <TipoChip nombre={a.tipoNombre} size="sm" />
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        )}
      </div>
    </SidePanel>
  );
}

function NuevaActaModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { catalogos, toast } = useApp();
  const [form, setForm] = useState({
    expediente: "",
    tipoActaId: catalogos.tiposActa[0]?.id ?? 0,
    estadoActaId: catalogos.estadosActa[0]?.id ?? 0,
    conciliadorNombre: "",
    conciliadorEmail: "",
    fecha: toYmd(new Date()),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: typeof f[key] === "number" ? Number(e.target.value) : e.target.value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await crearActa({
        expediente: form.expediente.trim() || null,
        tipoActaId: form.tipoActaId,
        estadoActaId: form.estadoActaId,
        conciliadorNombre: form.conciliadorNombre.trim() || null,
        conciliadorEmail: form.conciliadorEmail.trim() || null,
        fecha: form.fecha || null,
      });
      toast("Acta cargada en la bandeja");
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Cargar acta"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="form-acta" variant="primary" disabled={saving}>
            {saving ? "Guardando…" : "Cargar acta"}
          </Button>
        </>
      }
    >
      <form id="form-acta" className="form" onSubmit={submit}>
        {error && <div className="notice notice--error">{error}</div>}
        <div className="form-grid">
          <div className="field">
            <label htmlFor="ac-expediente">Expediente</label>
            <input id="ac-expediente" type="text" className="num" placeholder="SECLO 123456/2026" value={form.expediente} onChange={set("expediente")} />
          </div>
          <div className="field">
            <label htmlFor="ac-fecha">Fecha</label>
            <input id="ac-fecha" type="date" value={form.fecha} onChange={set("fecha")} />
          </div>
          <div className="field">
            <label htmlFor="ac-tipo">Resultado</label>
            <select id="ac-tipo" value={form.tipoActaId} onChange={set("tipoActaId")}>
              {catalogos.tiposActa.map((t) => (
                <option key={t.id} value={t.id}>
                  {ETIQUETA_TIPO_ACTA[t.codigo] ?? t.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ac-estado">Estado del acta</label>
            <select id="ac-estado" value={form.estadoActaId} onChange={set("estadoActaId")}>
              {catalogos.estadosActa.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ac-concil">Conciliador</label>
            <input id="ac-concil" type="text" value={form.conciliadorNombre} onChange={set("conciliadorNombre")} />
          </div>
          <div className="field">
            <label htmlFor="ac-concil-email">Email del conciliador</label>
            <input id="ac-concil-email" type="email" value={form.conciliadorEmail} onChange={set("conciliadorEmail")} />
          </div>
        </div>
      </form>
    </Modal>
  );
}
