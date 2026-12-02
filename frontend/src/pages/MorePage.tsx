import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AppShell } from '../AppShell';
import { useAuth } from '../auth/AuthContext';
import { BackupIndicator } from '../components/BackupIndicator';
import { useReviewCount } from '../hooks/useReviewCount';

/**
 * «Más», la quinta pestaña del móvil (R.6): el usuario y el estado de las copias, que en el
 * ordenador están en la cabecera, y los accesos que no caben en la barra de abajo.
 */
export function MorePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const reviewCount = useReviewCount() ?? 0;
  const [leaving, setLeaving] = useState(false);

  if (!user) return null;

  async function handleLogout() {
    setLeaving(true);
    await logout();
    navigate('/entrar', { replace: true });
  }

  const links: { label: string; hint: string; path: string }[] = [
    {
      label: 'Revisar movimientos',
      hint: reviewCount > 0 ? `${reviewCount} pendientes` : 'Nada pendiente',
      path: '/movimientos/revisar',
    },
    { label: 'Importar extracto', hint: 'Excel de tu banco', path: '/movimientos/importar' },
    { label: 'Ajustes', hint: 'Cuentas, categorías, reglas…', path: '/ajustes' },
  ];

  return (
    <AppShell title="Más" current="Más">
      <section className="card panel more-user">
        <span className="avatar" style={{ background: user.color }} aria-hidden="true">
          {user.initial}
        </span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
          <strong style={{ fontSize: 16 }}>{user.display_name}</strong>
          <span style={{ fontSize: 13 }}>
            <BackupIndicator />
          </span>
        </div>
      </section>

      <nav className="card more-links" aria-label="Más opciones">
        {links.map((link) => (
          <button key={link.path} type="button" onClick={() => navigate(link.path)}>
            <strong>{link.label}</strong>
            <span className="muted">{link.hint}</span>
            <span aria-hidden="true" className="muted">
              ›
            </span>
          </button>
        ))}
      </nav>

      <button type="button" className="btn" onClick={handleLogout} disabled={leaving}>
        {leaving ? 'Saliendo…' : 'Cerrar sesión'}
      </button>
    </AppShell>
  );
}
