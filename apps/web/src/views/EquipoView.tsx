import { useState, type FormEvent } from "react";
import {
  actualizarIntegrante,
  crearIntegrante,
  fetchEquipoCompleto,
  type MiembroEquipo,
} from "../lib/domain";
import { UserPlus, Users } from "lucide-react";
import { nombreDe } from "../lib/persona";
import { Button, EmptyState, Persona, Pill } from "../components/primitives";
import { ErrorBox, Loading, Modal, PERFIL_LABEL, errorMessage, useApp, useAsync } from "../components/ui";

type PerfilElegido = "titular" | "abogado" | "asistente";

const perfilDe = (m: MiembroEquipo): PerfilElegido | null =>
  m.rol === "abogado" ? (m.esTitular ? "titular" : "abogado") : m.rol === "asistente" ? "asistente" : null;

/** Cómo se guarda cada perfil: el titular es un abogado con permiso extra. */
const comoSeGuarda = (p: PerfilElegido) =>
  p === "asistente" ? { rol: "asistente" as const, esTitular: false } : { rol: "abogado" as const, esTitular: p === "titular" };

/**
 * Administración del equipo (solo el titular): alta de integrantes, cambio de
 * perfil y bajas. La API impide dejar al estudio sin un titular activo.
 */
export function EquipoView() {
  const { userId, toast } = useApp();
  const equipo = useAsync(fetchEquipoCompleto, []);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);

  async function cambiar(m: MiembroEquipo, cambios: Parameters<typeof actualizarIntegrante>[1], aviso: string) {
    setGuardando(m.id);
    setError(null);
    try {
      await actualizarIntegrante(m.id, cambios);
      toast(aviso);
      equipo.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setGuardando(null);
    }
  }

  const filas = equipo.data ?? [];
  const select = (m: MiembroEquipo) => {
    const actual = perfilDe(m);
    return (
      <select
        aria-label={`Perfil de ${m.email}`}
        value={actual ?? ""}
        disabled={guardando === m.id || m.activo === false}
        onChange={(e) => {
          const nuevo = e.target.value as PerfilElegido;
          cambiar(m, comoSeGuarda(nuevo), `${nombreDe(m.email)} ahora es ${PERFIL_LABEL[nuevo].toLowerCase()}`);
        }}
      >
        {actual === null && <option value="">Sin perfil</option>}
        <option value="titular">{PERFIL_LABEL.titular}</option>
        <option value="abogado">{PERFIL_LABEL.abogado}</option>
        <option value="asistente">{PERFIL_LABEL.asistente}</option>
      </select>
    );
  };
  const accion = (m: MiembroEquipo) =>
    m.activo === false ? (
      <Button size="sm" disabled={guardando === m.id} onClick={() => cambiar(m, { activo: true }, `${nombreDe(m.email)} volvió a estar activo`)}>
        Reactivar
      </Button>
    ) : (
      <Button size="sm" variant="danger" disabled={guardando === m.id} onClick={() => cambiar(m, { activo: false }, `${nombreDe(m.email)} fue dado de baja`)}>
        Dar de baja
      </Button>
    );
  const estado = (m: MiembroEquipo) =>
    m.activo === false ? <Pill tono="neutral">Dado de baja</Pill> : <Pill tono="conciliado">Activo</Pill>;

  return (
    <section aria-label="Equipo" className="equipo">
      <div className="toolbar">
        <p className="ayuda">
          El abogado ve sus carpetas, el asistente ve todo y vincula actas, y el titular además administra el equipo.
        </p>
        <Button size="sm" icon={UserPlus} onClick={() => setCreando(true)}>
          Dar de alta
        </Button>
      </div>

      {error && (
        <div className="notice notice--error" role="alert">
          {error}
        </div>
      )}
      {equipo.error ? <ErrorBox error={equipo.error} onRetry={equipo.reload} /> : null}
      {!equipo.data && !equipo.error && <Loading />}
      {equipo.data && filas.length === 0 && (
        <div className="table-card">
          <EmptyState icon={Users} title="Todavía no hay integrantes" />
        </div>
      )}

      {filas.length > 0 && (
        <>
          <div className="table-card">
            <table className="data-table data-table--estatica">
              <thead>
                <tr>
                  <th scope="col">Integrante</th>
                  <th scope="col">Perfil</th>
                  <th scope="col">Estado</th>
                  <th scope="col">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filas.map((m) => (
                  <tr key={m.id} className={m.activo === false ? "is-inactivo" : undefined}>
                    <td>
                      <span className="integrante">
                        <Persona email={m.email} size="md" sufijo={m.id === userId ? "(vos)" : undefined} />
                        <span className="integrante__email">{m.email}</span>
                      </span>
                    </td>
                    <td className="col-select">{select(m)}</td>
                    <td>{estado(m)}</td>
                    <td className="col-accion">{accion(m)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="carpeta-cards" aria-label="Integrantes">
            {filas.map((m) => (
              <li key={m.id}>
                <div className="carpeta-card equipo-card">
                  <span className="carpeta-card__top">
                    <span className="integrante">
                      <Persona email={m.email} size="md" sufijo={m.id === userId ? "(vos)" : undefined} />
                      <span className="integrante__email">{m.email}</span>
                    </span>
                    {estado(m)}
                  </span>
                  <span className="equipo-card__acciones">
                    {select(m)}
                    {accion(m)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {creando && (
        <AltaIntegrante
          onClose={() => setCreando(false)}
          onCreated={(email) => {
            setCreando(false);
            toast(`${email} ya puede iniciar sesión`);
            equipo.reload();
          }}
        />
      )}
    </section>
  );
}

function AltaIntegrante({ onClose, onCreated }: { onClose: () => void; onCreated: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [perfil, setPerfil] = useState<PerfilElegido>("abogado");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const creado = await crearIntegrante({ email: email.trim(), password, ...comoSeGuarda(perfil) });
      onCreated(creado.email);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Dar de alta a un integrante"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="form-alta" variant="primary" disabled={saving || !email || password.length < 8}>
            {saving ? "Creando cuenta…" : "Dar de alta"}
          </Button>
        </>
      }
    >
      <form id="form-alta" className="form" onSubmit={submit}>
        {error && <div className="notice notice--error">{error}</div>}
        <div className="field">
          <label htmlFor="alta-email">Email</label>
          <input id="alta-email" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="alta-password">Contraseña inicial</label>
            <input
              id="alta-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="field__hint">Mínimo 8 caracteres. Pasásela a la persona por un canal privado.</p>
          </div>
          <div className="field">
            <label htmlFor="alta-perfil">Perfil</label>
            <select id="alta-perfil" value={perfil} onChange={(e) => setPerfil(e.target.value as PerfilElegido)}>
              <option value="abogado">{PERFIL_LABEL.abogado}: sus carpetas y su agenda</option>
              <option value="asistente">{PERFIL_LABEL.asistente}: todo el estudio, agenda y actas</option>
              <option value="titular">{PERFIL_LABEL.titular}: todo, más el equipo</option>
            </select>
          </div>
        </div>
      </form>
    </Modal>
  );
}
