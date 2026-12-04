import { api, type AlertLevel } from '../api';
import { useDashboard } from '../hooks/useDashboard';
import { maskMoneyText, useMoneyHidden } from '../privacy';
import { Eye, MoneyScope } from './MoneyScope';

const loadAlerts = (month?: string) => api.alerts(month);

const COLORS: Record<AlertLevel, { background: string; color: string }> = {
  danger: { background: 'var(--danger-bg)', color: 'var(--bad)' },
  warning: { background: 'var(--warn-bg)', color: 'var(--warn)' },
  positive: { background: 'var(--good-bg2)', color: 'var(--good)' },
  info: { background: 'var(--info-bg)', color: 'var(--info)' },
};

/** Con su propio ojo para el dinero (R.6i) */
export function AlertsCard(props: { month?: string }) {
  return (
    <MoneyScope id="AlertsCard">
      <AlertsCardBody {...props} />
    </MoneyScope>
  );
}

/** Avisos del mes (DISENO 9.5): presupuestos superados, gasto alto, cambios y recurrentes. */
function AlertsCardBody({ month }: { month?: string }) {
  useMoneyHidden();
  const { data, error } = useDashboard(loadAlerts, month);

  return (
    <div className="card panel">
      <h2 className="with-eye">
        Avisos <Eye />
      </h2>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p className="muted">Cargando…</p>}
      {data && data.items.length === 0 && (
        <p className="muted">Sin avisos este mes. Todo en orden.</p>
      )}
      {data?.items.map((alert, index) => (
        <div
          key={`${alert.kind}-${alert.category_id ?? index}`}
          className="alert-row"
          style={COLORS[alert.level]}
        >
          <strong style={{ color: COLORS[alert.level].color, whiteSpace: 'nowrap' }}>
            {maskMoneyText(alert.title)}
          </strong>
          <span style={{ color: 'var(--ink)' }}>{maskMoneyText(alert.message)}</span>
        </div>
      ))}
    </div>
  );
}
