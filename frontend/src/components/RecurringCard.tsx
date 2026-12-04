import { useCallback } from 'react';
import { api } from '../api';
import { formatDate, formatEur, formatEurRounded } from '../format';
import { useDashboard } from '../hooks/useDashboard';
import { useMoneyHidden } from '../privacy';
import { Eye, MoneyScope } from './MoneyScope';

type Props = { month?: string; accountId: number | null };

/** Con su propio ojo para el dinero (R.6i) */
export function RecurringCard(props: Props) {
  return (
    <MoneyScope id="RecurringCard">
      <RecurringCardBody {...props} />
    </MoneyScope>
  );
}

/**
 * Pagos recurrentes detectados en los extractos (DISENO 8.4): suscripciones, recibos, seguros…
 * Va en la fila de indicadores de Movimientos (R.6l): el total al mes en grande y debajo la
 * lista, que se desliza si hay muchos. Sigue al banco elegido arriba.
 */
function RecurringCardBody({ month, accountId }: Props) {
  useMoneyHidden();
  // useDashboard necesita una función estable: cambia solo al cambiar de cuenta
  const load = useCallback((m?: string) => api.recurring(m, accountId), [accountId]);
  const { data, error } = useDashboard(load, month);
  const items = data?.items ?? [];

  return (
    <div className="card panel kpi">
      <span className="between kpi-head">
        <span className="muted kpi-label">Pagos recurrentes</span>
        <Eye />
      </span>
      {error ? (
        <span className="err" role="alert" style={{ fontSize: 13 }}>
          {error}
        </span>
      ) : !data ? (
        <span className="muted kpi-hint">Cargando…</span>
      ) : items.length === 0 ? (
        <>
          <span className="num kpi-value">—</span>
          <span
            className="muted kpi-hint"
            title="Hacen falta al menos 3 meses seguidos de un mismo cobro (2 años para los anuales)"
          >
            Ninguno detectado todavía
          </span>
        </>
      ) : (
        <>
          <span className="num kpi-value">
            {formatEurRounded(data.monthly_total)}
            <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>
              {' '}
              /mes · {items.length}
            </span>
          </span>
          <ul className="recurring-scroll" aria-label="Pagos recurrentes">
            {items.map((item) => (
              <li
                key={item.key}
                title={`${item.category_name} · ${item.account_name} · ${
                  item.frequency === 'monthly' ? 'mensual' : 'anual'
                } · próximo ${formatDate(item.next_date)}`}
              >
                <span className="recurring-name">
                  {item.description}
                  {item.is_new && (
                    <span
                      className="badge"
                      style={{ background: 'var(--info-bg)', color: 'var(--info)', marginLeft: 6 }}
                    >
                      Nuevo
                    </span>
                  )}
                </span>
                <span className="num" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {formatEur(item.amount)}
                  {item.frequency === 'annual' ? '/año' : ''}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
