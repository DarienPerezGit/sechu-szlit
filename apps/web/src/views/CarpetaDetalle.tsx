import { useState } from "react";
import { ApiError } from "../lib/api";
import { actualizarCarpeta, fetchAudienciasDeCarpeta, fetchBitacora, fetchCarpeta } from "../lib/domain";
import { alias, describirAccion, estadoCasoTone, fmtDate, fmtDateTime, fmtHora } from "../lib/format";
import { AudienciaForm } from "../components/AudienciaForm";
import {
  AbogadoTag,
  ErrorBox,
  Loading,
  Modal,
  TipoBadge,
  errorMessage,
  puedeEditarCarpeta,
  useApp,
  useAsync,
} from "../components/ui";

export function CarpetaDetalle({ id, onClose }: { id: string; onClose: () => void }) {
  const app = useApp();
  const { catalogos, equipo, perfil, toast } = app;
  const carpeta = useAsync(() => fetchCarpeta(id), [id]);
  const audiencias = useAsync(() => fetchAudienciasDeCarpeta(id), [id]);
  const bitacora = useAsync(() => fetchBitacora(id), [id]);
  const [agendando, setAgendando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [conflicto, setConflicto] = useState<string | null>(null);

  const reloadAll = () => {
    carpeta.reload();
    audiencias.reload();
    bitacora.reload();
  };

  async function cambiar(campo: "estadoCasoId" | "sectorActualId" | "abogadoResponsableId", valor: number | string) {
    const c = carpeta.data;
    if (!c) return;
    setGuardando(true);
    setConflicto(null);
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
      setConflicto(
        err instanceof ApiError && err.status === 409
          ? "Otra persona modificó esta carpeta. Se recargaron los datos."
          : errorMessage(err),
      );
    } finally {
      setGuardando(false);
      reloadAll();
    }
  }

  const c = carpeta.data;
  const editable = c ? puedeEditarCarpeta(app, c) : false;
  const responsable = c ? equipo.find((m) => m.id === c.abogadoResponsableId) : undefined;
  return (
    <>
      <Modal title="📁 Carpeta del caso" onClose={onClose} footer={<button type="button" className="primary" onClick={onClose}>Cerrar</button>}>
        {carpeta.error ? <ErrorBox error={carpeta.error} onRetry={carpeta.reload} /> : null}
        {!c && !carpeta.error && <Loading />}
        {c && (
          <>
            <div className="success-box">
              <strong>{c.caratula}</strong>
              <br />
              <span className="small">
                Expte. {c.expediente} · Demandada: {c.demandada} · versión {c.version}
                {editable && (
                  <>
                    <br />
                    Abogado responsable: {responsable?.email ?? "—"}
                  </>
                )}
              </span>
            </div>

            {conflicto && <div className="warn-box">{conflicto}</div>}
            {!editable ? (
              <p className="card-meta">
                <span className={`pill pill-${estadoCasoTone(catalogos.estadosCaso.find((e) => e.id === c.estadoCasoId)?.codigo)}`}>
                  {catalogos.estadosCaso.find((e) => e.id === c.estadoCasoId)?.nombre ?? "—"}
                </span>
                <span className="sector-tag">{catalogos.sectores.find((s) => s.id === c.sectorActualId)?.nombre ?? "—"}</span>
                <span className="small muted">a cargo de</span> <AbogadoTag email={responsable?.email} />
                <br />
                <span className="small muted">
                  {responsable?.esTitular
                    ? `El estado y el sector los cambia ${alias(responsable.email)}, titular del estudio.`
                    : `El estado y el sector los cambia ${alias(responsable?.email)} o el titular del estudio.`}
                </span>
              </p>
            ) : (
            <div className="form-grid-2">
              <div className="form-row">
                <label htmlFor="det-estado">Estado del caso</label>
                <select id="det-estado" disabled={guardando} value={c.estadoCasoId} onChange={(e) => cambiar("estadoCasoId", Number(e.target.value))}>
                  {catalogos.estadosCaso.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <label htmlFor="det-sector">Sector actual</label>
                <select id="det-sector" disabled={guardando} value={c.sectorActualId} onChange={(e) => cambiar("sectorActualId", Number(e.target.value))}>
                  {catalogos.sectores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre}
                    </option>
                  ))}
                </select>
              </div>
              {perfil === "titular" && (
                <div className="form-row">
                  <label htmlFor="det-responsable">Abogado responsable</label>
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
                          {m.email}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
            )}
          </>
        )}

        <p className="subhead">📅 Audiencias del caso</p>
        {audiencias.error ? <ErrorBox error={audiencias.error} onRetry={audiencias.reload} /> : null}
        {audiencias.data?.length === 0 && <p className="small muted">Sin audiencias agendadas.</p>}
        {audiencias.data?.map((a, i) => (
          <div key={a.id} className="timeline-item">
            <div className="timeline-title">
              S{i + 1} · {fmtDate(a.fecha)} {fmtHora(a.hora)} <TipoBadge nombre={a.tipoNombre} color={a.tipoColor} />{" "}
              <AbogadoTag email={a.abogadoEmail} /> <span className={`estado-badge estado-${a.estado}`}>{a.estado}</span>
            </div>
            {a.notasInternas && <div className="small muted">{a.notasInternas}</div>}
          </div>
        ))}
        {c && (
          <button type="button" className="btn-sm primary" onClick={() => setAgendando(true)}>
            ➕ Agendar próxima audiencia
          </button>
        )}

        <p className="subhead">📝 Bitácora</p>
        {bitacora.error ? <ErrorBox error={bitacora.error} onRetry={bitacora.reload} /> : null}
        <div className="bitacora">
          {bitacora.data?.map((b) => (
            <div key={b.id} className="bitacora-item">
              <strong>{b.usuarioEmail ?? "sistema"}</strong> · <span className="muted">{fmtDateTime(b.fecha)}</span>
              <br />
              {describirAccion(b.accionRealizada, b.metadata)}
            </div>
          ))}
        </div>
      </Modal>
      {agendando && c && (
        <AudienciaForm
          carpeta={c}
          onClose={() => setAgendando(false)}
          onSaved={() => {
            setAgendando(false);
            reloadAll();
          }}
        />
      )}
    </>
  );
}
