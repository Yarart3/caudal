import { useCallback, useState } from 'react';
import { api, type RecurringPayment } from '../api';
import { formatDate, formatEur, formatEurRounded } from '../format';
import { notifyDataChanged } from '../events';
import { useDashboard } from '../hooks/useDashboard';
import { useMoneyHidden } from '../privacy';
import { ManualRecurringDialog } from './ManualRecurringDialog';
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
 * lista, que se desliza si hay muchos. Sigue al banco elegido arriba. Con «+» se apunta uno a
 * mano (R.6o). Todos llevan un lápiz y una papelera: los detectados, al editarlos, pasan a ser «a
 * mano»; al borrarlos, se ocultan (y se pueden volver a enseñar abajo).
 */
function RecurringCardBody({ month, accountId }: Props) {
  useMoneyHidden();
  // useDashboard necesita una función estable: cambia solo al cambiar de cuenta
  const load = useCallback((m?: string) => api.recurring(m, accountId), [accountId]);
  const { data, error } = useDashboard(load, month);
  const items = data?.items ?? [];
  // null = cerrado; 'new' = añadir; un pago = editarlo o (remove) borrarlo
  const [editing, setEditing] = useState<
    { item: RecurringPayment; remove: boolean } | 'new' | null
  >(null);

  return (
    <div className="card panel kpi">
      <span className="between kpi-head">
        <span className="muted kpi-label">Pagos recurrentes</span>
        <span className="row" style={{ gap: 2 }}>
          <button
            type="button"
            className="eye-btn no-print"
            onClick={() => setEditing('new')}
            aria-label="Añadir un pago recurrente a mano"
            title="Añadir un pago recurrente a mano"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
          <Eye />
        </span>
      </span>
      {editing !== null && (
        <ManualRecurringDialog
          item={editing === 'new' ? undefined : editing.item}
          remove={editing !== 'new' && editing.remove}
          accountId={accountId}
          onClose={() => setEditing(null)}
        />
      )}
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
            Ninguno detectado todavía · pulsa + para añadir uno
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
                title={`${item.category_name}${item.account_name ? ` · ${item.account_name}` : ''} · ${
                  item.frequency === 'monthly' ? 'mensual' : 'anual'
                } · próximo ${formatDate(item.next_date)}`}
              >
                <span className="recurring-name">
                  {item.description}
                  {item.manual_id != null && (
                    <span className="muted" style={{ fontSize: 11, marginLeft: 6 }}>
                      a mano
                    </span>
                  )}
                  {item.is_new && (
                    <span
                      className="badge"
                      style={{ background: 'var(--info-bg)', color: 'var(--info)', marginLeft: 6 }}
                    >
                      Nuevo
                    </span>
                  )}
                </span>
                <span className="row" style={{ gap: 2, flexWrap: 'nowrap' }}>
                  <span className="num" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {formatEur(item.amount)}
                    {item.frequency === 'annual' ? '/año' : ''}
                  </span>
                  {
                    <>
                      <button
                        type="button"
                        className="eye-btn rec-btn no-print"
                        onClick={() => setEditing({ item, remove: false })}
                        aria-label={`Editar «${item.description}»`}
                        title="Editar"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M4 20h4L19 9l-4-4L4 16z" />
                          <path d="M13 7l4 4" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="eye-btn rec-btn no-print"
                        onClick={() => setEditing({ item, remove: true })}
                        aria-label={`Borrar «${item.description}»`}
                        title="Borrar"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
                        </svg>
                      </button>
                    </>
                  }
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {data && data.hidden_count > 0 && (
        <span className="muted" style={{ fontSize: 12 }}>
          {data.hidden_count} {data.hidden_count === 1 ? 'oculto' : 'ocultos'} ·{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() =>
              api
                .showHiddenRecurring()
                .then(() => notifyDataChanged())
                .catch(() => undefined)
            }
          >
            volver a mostrar
          </button>
        </span>
      )}
    </div>
  );
}
