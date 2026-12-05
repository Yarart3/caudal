import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, errorMessage, type Me, type SessionInfo } from '../api';
import { notifyBackupChanged } from '../events';
import { formatMoment } from '../format';
import { useBackupStatus } from '../hooks/useBackupStatus';
import { getTheme, setTheme, type Theme } from '../theme';
import { lastBackupText } from './backupText';
import { Modal } from './Modal';

const MIN_PASSWORD = 8;
const THEMES: { value: Theme; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

/**
 * El usuario, abajo de la barra lateral (R.6o). Al pulsarlo se abre un menú hacia arriba: tema,
 * copias de seguridad (con «Hacer copia ahora»), cambiar la contraseña, sesiones abiertas y
 * cerrar sesión. Si las copias necesitan atención, la inicial lleva un punto rojo.
 */
export function ProfileMenu({
  user,
  folded,
  leaving,
  onLogout,
}: {
  user: Me;
  folded: boolean;
  leaving: boolean;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<'password' | 'sessions' | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const { status } = useBackupStatus();
  const backupProblem =
    status !== null &&
    (!status.configured || status.stale || status.destinations.some((d) => !d.ok));

  // Se cierra al pulsar fuera o con Esc
  useEffect(() => {
    if (!open) return;
    function onDown(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function openDialog(which: 'password' | 'sessions') {
    setOpen(false);
    setDialog(which);
  }

  return (
    <div className="side-user" ref={ref}>
      <button
        type="button"
        className="side-user-btn"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={folded ? user.display_name : 'Tu perfil'}
      >
        <span
          className="avatar"
          style={{ width: 36, height: 36, fontSize: 15, background: user.color }}
          aria-hidden="true"
        >
          {user.initial}
          {backupProblem && <span className="avatar-alert" />}
        </span>
        <strong className="side-text side-user-name">{user.display_name}</strong>
        {backupProblem && (
          <span className="sr-only"> (las copias de seguridad necesitan atención)</span>
        )}
      </button>

      {open && (
        <div className="profile-menu" role="menu" aria-label="Tu perfil">
          <strong style={{ fontSize: 15 }}>{user.display_name}</strong>
          <ThemeChooser />
          <BackupSection />
          <div className="profile-actions">
            <button type="button" role="menuitem" onClick={() => openDialog('password')}>
              Cambiar contraseña
            </button>
            <button type="button" role="menuitem" onClick={() => openDialog('sessions')}>
              Sesiones abiertas
            </button>
            <button
              type="button"
              role="menuitem"
              className="danger"
              onClick={onLogout}
              disabled={leaving}
            >
              {leaving ? 'Saliendo…' : 'Cerrar sesión'}
            </button>
          </div>
        </div>
      )}

      {dialog === 'password' && <PasswordDialog onClose={() => setDialog(null)} />}
      {dialog === 'sessions' && <SessionsDialog onClose={() => setDialog(null)} />}
    </div>
  );
}

function ThemeChooser() {
  const [theme, setCurrent] = useState<Theme>(getTheme);
  return (
    <div className="profile-section">
      <span className="muted profile-label">Tema</span>
      <div className="seg" role="group" aria-label="Tema">
        {THEMES.map((t) => (
          <button
            key={t.value}
            type="button"
            className={theme === t.value ? 'on' : undefined}
            aria-pressed={theme === t.value}
            onClick={() => {
              setTheme(t.value);
              setCurrent(t.value);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function BackupSection() {
  const { status, reload } = useBackupStatus();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function run() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await api.runBackup();
      const failed = result.status.destinations.filter((d) => !d.ok).map((d) => d.label);
      setMessage(
        !result.ok
          ? { ok: false, text: 'No se ha podido guardar en ningún sitio.' }
          : failed.length > 0
            ? { ok: false, text: `Hecha, pero no en: ${failed.join(', ')}.` }
            : { ok: true, text: 'Copia hecha.' },
      );
    } catch (err) {
      setMessage({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(false);
      reload();
      notifyBackupChanged();
    }
  }

  return (
    <div className="profile-section">
      <span className="muted profile-label">Copias de seguridad</span>
      {status === null ? (
        <span className="muted">Cargando…</span>
      ) : !status.configured ? (
        <span className="err">Desactivadas: falta la contraseña de backup.</span>
      ) : (
        <>
          <span className={status.stale ? 'err' : undefined}>{lastBackupText(status)}</span>
          <span style={{ fontSize: 13 }}>
            {status.destinations.map((d, i) => (
              <span
                key={d.destination}
                className={d.ok ? undefined : 'backup-bad'}
                title={d.message ?? undefined}
              >
                {i > 0 && ' · '}
                {d.label} {d.ok ? '✓' : '✗'}
              </span>
            ))}
          </span>
        </>
      )}
      <button
        type="button"
        className="btn btn-sm"
        onClick={run}
        disabled={busy || status?.configured === false}
      >
        {busy ? 'Haciendo copia…' : 'Hacer copia ahora'}
      </button>
      {message && (
        <span className={message.ok ? 'ok' : 'err'} role="status" style={{ fontSize: 13 }}>
          {message.text}
        </span>
      )}
    </div>
  );
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (next.length < MIN_PASSWORD)
      return setError(`La nueva tiene que tener al menos ${MIN_PASSWORD} caracteres`);
    if (next !== repeat) return setError('Las dos contraseñas nuevas no coinciden');
    setBusy(true);
    setError(null);
    try {
      await api.changePassword(current, next);
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Modal title="Contraseña cambiada" onClose={onClose}>
        <p>
          Listo. Aquí sigues dentro; en los demás dispositivos se ha cerrado la sesión y tendrás que
          entrar con la contraseña nueva.
        </p>
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Cerrar
        </button>
      </Modal>
    );
  }

  return (
    <Modal title="Cambiar contraseña" onClose={onClose}>
      <form className="panel-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="pw-actual">Contraseña actual</label>
          <input
            id="pw-actual"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="pw-nueva">Contraseña nueva (mínimo {MIN_PASSWORD} caracteres)</label>
          <input
            id="pw-nueva"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="pw-repetir">Repite la nueva</label>
          <input
            id="pw-repetir"
            type="password"
            autoComplete="new-password"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
          />
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          Al cambiarla se cierra la sesión en tus otros dispositivos (aquí sigues dentro).
        </p>
        {error && (
          <span className="err" role="alert">
            {error}
          </span>
        )}
        <button
          type="submit"
          className="btn btn-primary"
          disabled={busy || current === '' || next === ''}
        >
          {busy ? 'Cambiando…' : 'Cambiar contraseña'}
        </button>
      </form>
    </Modal>
  );
}

/** «Mozilla/5.0 (iPhone…) … Safari» → «Safari en iPhone» */
function deviceLabel(agent: string | null): string {
  if (!agent) return 'Dispositivo desconocido';
  const system = /iPhone/.test(agent)
    ? 'iPhone'
    : /iPad/.test(agent)
      ? 'iPad'
      : /Android/.test(agent)
        ? 'Android'
        : /Windows/.test(agent)
          ? 'Windows'
          : /Mac OS X|Macintosh/.test(agent)
            ? 'Mac'
            : /Linux/.test(agent)
              ? 'Linux'
              : 'otro sistema';
  const browser = /Edg\//.test(agent)
    ? 'Edge'
    : /Firefox|FxiOS/.test(agent)
      ? 'Firefox'
      : /Chrome|CriOS/.test(agent)
        ? 'Chrome'
        : /Safari/.test(agent)
          ? 'Safari'
          : 'Navegador';
  return `${browser} en ${system}`;
}

function SessionsDialog({ onClose }: { onClose: () => void }) {
  const [sessions, setSessions] = useState<SessionInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    api
      .sessions()
      .then((list) => alive && setSessions(list))
      .catch((err: unknown) => alive && setError(errorMessage(err)));
    return () => {
      alive = false;
    };
  }, [reload]);

  async function act(action: () => Promise<string>) {
    setBusy(true);
    setError(null);
    try {
      setMessage(await action());
      setReload((n) => n + 1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const others = sessions?.filter((s) => !s.current).length ?? 0;
  return (
    <Modal title="Sesiones abiertas" onClose={onClose}>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
        Dónde tienes Caudal abierto con tu usuario. Si no reconoces alguna, ciérrala (y cambia la
        contraseña).
      </p>
      {sessions === null ? (
        !error && <p className="muted">Cargando…</p>
      ) : (
        <ul className="edit-list">
          {sessions.map((s) => (
            <li key={s.id} className="between">
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <strong>
                  {deviceLabel(s.user_agent)}
                  {s.current && <span className="muted"> · este</span>}
                </strong>
                <span className="muted" style={{ fontSize: 13 }}>
                  Último uso: {formatMoment(s.last_seen_at)} · desde {formatMoment(s.created_at)}
                </span>
              </span>
              {!s.current && (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      await api.closeSession(s.id);
                      return 'Sesión cerrada';
                    })
                  }
                >
                  Cerrar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <span className="err" role="alert">
          {error}
        </span>
      )}
      {message && (
        <span className="ok" role="status">
          {message}
        </span>
      )}
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-danger"
          disabled={busy || others === 0}
          onClick={() =>
            act(async () => {
              const { closed } = await api.closeOtherSessions();
              return closed === 1 ? '1 sesión cerrada' : `${closed} sesiones cerradas`;
            })
          }
        >
          Cerrar las demás
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Hecho
        </button>
      </div>
    </Modal>
  );
}
