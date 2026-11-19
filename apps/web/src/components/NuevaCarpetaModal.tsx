import { useState, type FormEvent } from "react";
import { crearCarpeta, type Carpeta } from "../lib/domain";
import { nombreDe } from "../lib/persona";
import { Button } from "./primitives";
import { Modal, errorMessage, useApp } from "./ui";

/** Alta de carpeta. El titular elige responsable; el abogado la crea a su nombre. */
export function NuevaCarpetaModal({ onClose, onCreated }: { onClose: () => void; onCreated: (c: Carpeta) => void }) {
  const { catalogos, equipo, perfil, userId, toast } = useApp();
  const sectores = catalogos.sectores;
  const abogados = equipo.filter((m) => m.rol === "abogado");
  const [form, setForm] = useState({
    caratula: "",
    expediente: "",
    demandada: "",
    abogadoResponsableId: userId,
    sectorActualId: sectores[0]?.id ?? 0,
    estadoCasoId: catalogos.estadosCaso.find((e) => e.codigo === "en_tramite")?.id ?? catalogos.estadosCaso[0]?.id ?? 0,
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
      const carpeta = await crearCarpeta({
        ...form,
        caratula: form.caratula.trim(),
        expediente: form.expediente.trim(),
        demandada: form.demandada.trim(),
      });
      toast("Carpeta creada");
      onCreated(carpeta);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Nueva carpeta"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="form-carpeta" variant="primary" disabled={saving}>
            {saving ? "Creando…" : "Crear carpeta"}
          </Button>
        </>
      }
    >
      <form id="form-carpeta" className="form" onSubmit={submit}>
        {error && <div className="notice notice--error">{error}</div>}
        <div className="field">
          <label htmlFor="cp-caratula">Carátula</label>
          <input id="cp-caratula" type="text" required placeholder="Pérez, Juan c/ Acme S.A. s/ despido" value={form.caratula} onChange={set("caratula")} />
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="cp-expediente">Expediente</label>
            <input id="cp-expediente" type="text" className="num" required placeholder="SECLO 123456/2026" value={form.expediente} onChange={set("expediente")} />
          </div>
          <div className="field">
            <label htmlFor="cp-demandada">Demandada</label>
            <input id="cp-demandada" type="text" required placeholder="Acme S.A." value={form.demandada} onChange={set("demandada")} />
          </div>
          <div className="field">
            <label htmlFor="cp-sector">Sector</label>
            <select id="cp-sector" value={form.sectorActualId} onChange={set("sectorActualId")}>
              {sectores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="cp-estado">Estado</label>
            <select id="cp-estado" value={form.estadoCasoId} onChange={set("estadoCasoId")}>
              {catalogos.estadosCaso.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>
          </div>
          {perfil === "titular" && (
            <div className="field">
              <label htmlFor="cp-responsable">Abogado responsable</label>
              <select id="cp-responsable" value={form.abogadoResponsableId} onChange={set("abogadoResponsableId")}>
                {abogados.map((m) => (
                  <option key={m.id} value={m.id}>
                    {nombreDe(m.email)}
                    {m.esTitular ? " (titular)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
