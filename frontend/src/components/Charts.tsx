import { useCallback, useState, type PointerEvent, type ReactNode } from 'react';
import type { AccountBalance, CashflowMonth, NetWorthMonth } from '../api';
import { formatEur, formatMonth, formatMonthShort, formatSigned } from '../format';
import { useMoneyHidden } from '../privacy';
import { Eye, MoneyScope } from './MoneyScope';

// Gráficos en CSS, como la maqueta (DISENO §2 y §10): una barra es un div con la altura
// proporcional al máximo y el donut es un conic-gradient. Los importes llegan como texto y solo
// se pasan a Number para calcular el dibujo; las cifras que se leen salen tal cual de la API.

const BAR_HEIGHT = 180;
const STACK_HEIGHT = 190;

const toNumber = (amount: string) => Math.max(0, Number(amount));
const height = (value: number, max: number, full: number) =>
  max > 0 ? Math.round((value / max) * full) : 0;

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="row muted legend">
      {items.map((item) => (
        <span key={item.label} className="row" style={{ gap: 6 }}>
          <span className="dot" style={{ background: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

/** Con su propio ojo para el dinero (R.6i) */
export function IncomeExpenseChart(props: { history: CashflowMonth[] }) {
  return (
    <MoneyScope id="IncomeExpenseChart">
      <IncomeExpenseChartBody {...props} />
    </MoneyScope>
  );
}

/**
 * Ingresos vs gastos, 12 meses (pestaña Movimientos). El último es el mes elegido.
 * Al pasar el ratón por un mes, o al tocarlo (móvil), sale una etiqueta con sus cifras;
 * el toque la deja fija hasta tocar otra vez el mismo mes.
 */
function IncomeExpenseChartBody({ history }: { history: CashflowMonth[] }) {
  useMoneyHidden();
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const max = Math.max(...history.flatMap((m) => [toNumber(m.income), toNumber(m.expense)]), 0);
  const last = history.length - 1;
  const active = hover ?? pinned;
  const toggle = (i: number) => setPinned((p) => (p === i ? null : i));
  return (
    <div className="card panel">
      <div className="between">
        <h2 className="with-eye">
          Ingresos vs gastos · 12 meses <Eye />
        </h2>
        <Legend
          items={[
            { label: 'Ingresos', color: 'var(--accent)' },
            { label: 'Gastos', color: 'var(--exp)' },
          ]}
        />
      </div>
      <div
        className={active === null ? 'bars' : 'bars has-active'}
        role="group"
        aria-label="Ingresos y gastos de los últimos 12 meses"
        onPointerLeave={() => setHover(null)}
      >
        {history.map((m, i) => {
          const balance = (Number(m.income) - Number(m.expense)).toFixed(2);
          const side = i < 2 ? 'left' : i > last - 2 ? 'right' : 'center';
          return (
            <div
              key={m.month}
              className={i === active ? 'bar-col active' : 'bar-col'}
              role="button"
              tabIndex={0}
              aria-pressed={i === pinned}
              aria-label={`${formatMonth(m.month)}: ingresos ${formatEur(m.income)}, gastos ${formatEur(m.expense)}`}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(i)}
              onClick={() => toggle(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggle(i);
                }
              }}
            >
              {i === active && (
                <div className={`bar-tip ${side}`} aria-hidden="true">
                  <strong>{formatMonth(m.month)}</strong>
                  <span className="row" style={{ gap: 6 }}>
                    <span className="dot" style={{ background: 'var(--accent)' }} />
                    Ingresos <span className="tnum">{formatEur(m.income)}</span>
                  </span>
                  <span className="row" style={{ gap: 6 }}>
                    <span className="dot" style={{ background: 'var(--exp)' }} />
                    Gastos <span className="tnum">{formatEur(m.expense)}</span>
                  </span>
                  <span className="muted">
                    Diferencia <span className="tnum">{formatSigned(balance)}</span>
                  </span>
                </div>
              )}
              <div className="bar-pair">
                <div
                  style={{
                    height: Math.max(2, height(toNumber(m.income), max, BAR_HEIGHT)),
                    background: 'var(--accent)',
                  }}
                />
                <div
                  style={{
                    height: Math.max(2, height(toNumber(m.expense), max, BAR_HEIGHT)),
                    background: 'var(--exp)',
                  }}
                />
              </div>
              <span className={i === last ? 'bar-label on' : 'bar-label'}>
                {formatMonthShort(m.month)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Con su propio ojo para el dinero (R.6i) */
export function NetWorthChart(props: { history: NetWorthMonth[] }) {
  return (
    <MoneyScope id="NetWorthChart">
      <NetWorthChartBody {...props} />
    </MoneyScope>
  );
}

/** Evolución del patrimonio, 12 meses: barras apiladas inversiones + liquidez. */
function NetWorthChartBody({ history }: { history: NetWorthMonth[] }) {
  useMoneyHidden();
  // Al pintarse (o cambiar de mes o de banco), deslizada hasta el final: el mes elegido
  const lastMonth = history[history.length - 1]?.month;
  const scrollToEnd = useCallback(
    (node: HTMLDivElement | null) => {
      if (node && lastMonth) node.scrollLeft = node.scrollWidth;
    },
    [lastMonth],
  );
  const totals = history.map((m) => toNumber(m.investments) + toNumber(m.liquidity));
  const max = Math.max(...totals, 0);
  const last = history.length - 1;
  return (
    <div className="card panel">
      <div className="between">
        <h2 className="with-eye">
          Evolución del patrimonio · 12 meses <Eye />
        </h2>
        <Legend
          items={[
            { label: 'Inversiones', color: 'var(--inv)' },
            { label: 'Liquidez', color: 'var(--liq)' },
          ]}
        />
      </div>
      {/* Con barra para deslizar (R.6o): cabe en un tercio de la fila y empieza en el último mes */}
      <div
        ref={scrollToEnd}
        className="bars bars-scroll"
        style={{ gap: 8 }}
        role="img"
        aria-label="Patrimonio a final de cada uno de los últimos 12 meses"
      >
        {history.map((m, i) => (
          <div
            key={m.month}
            className="bar-col"
            title={`${formatMonth(m.month)}: inversiones ${formatEur(m.investments)} · liquidez ${formatEur(m.liquidity)}`}
          >
            <div className="stackbar">
              <div
                style={{
                  height: height(toNumber(m.investments), max, STACK_HEIGHT),
                  background: 'var(--inv)',
                  borderRadius: '3px 3px 0 0',
                }}
              />
              <div
                style={{
                  height: height(toNumber(m.liquidity), max, STACK_HEIGHT),
                  background: 'var(--liq)',
                }}
              />
            </div>
            <span className={i === last ? 'bar-label on' : 'bar-label'}>
              {formatMonthShort(m.month)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export type Slice = { label: string; amount: string; color: string };

/**
 * Donut con su leyenda: el dinero y el porcentaje de cada porción (R.6o). `center` va dentro del
 * círculo; al pasar el ratón (o tocar) una porción o su línea de la leyenda, el centro enseña esa
 * porción.
 */
export function Donut({
  slices,
  label,
  size = 168,
  center,
}: {
  slices: Slice[];
  label: string;
  size?: number;
  center?: ReactNode;
}) {
  useMoneyHidden();
  const [active, setActive] = useState<number | null>(null);
  const values = slices.map((s) => toNumber(s.amount));
  const total = values.reduce((a, b) => a + b, 0);
  const percent = (i: number) => (total > 0 ? Math.round((values[i] / total) * 100) : 0);
  // Dónde empieza y acaba cada porción, en % de la vuelta (desde arriba, en el sentido del reloj)
  const bounds: [number, number][] = [];
  let start = 0;
  const stops = slices.map((s, i) => {
    const end = start + (total > 0 ? (values[i] / total) * 100 : 0);
    bounds.push([start, end]);
    const stop = `${s.color} ${start.toFixed(2)}% ${end.toFixed(2)}%`;
    start = end;
    return stop;
  });
  const inner = Math.round(size * 0.62);

  function onPointer(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - (box.left + box.width / 2);
    const dy = event.clientY - (box.top + box.height / 2);
    const radius = Math.hypot(dx, dy);
    if (radius < inner / 2 || radius > box.width / 2) return setActive(null); // en el hueco
    const turn = (((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360) / 3.6;
    const found = bounds.findIndex(([from, to]) => turn >= from && turn < to);
    setActive(found >= 0 ? found : null);
  }

  const shown = active !== null ? slices[active] : null;
  return (
    <div className="row" style={{ flexWrap: 'wrap', gap: 20 }}>
      <div
        className="donut"
        role="img"
        aria-label={label}
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={() => setActive(null)}
        style={{
          width: size,
          height: size,
          background: total > 0 ? `conic-gradient(${stops.join(', ')})` : 'var(--soft)',
        }}
      >
        <div className="donut-in" style={{ width: inner, height: inner }}>
          {shown && active !== null ? (
            <>
              <span
                className="muted"
                style={{ fontSize: 12, textAlign: 'center', maxWidth: inner - 16 }}
              >
                {shown.label}
              </span>
              <span className="num" style={{ fontWeight: 700, fontSize: 16 }}>
                {formatEur(shown.amount)}
              </span>
              <span className="muted tnum" style={{ fontSize: 12 }}>
                {percent(active)} %
              </span>
            </>
          ) : (
            center
          )}
        </div>
      </div>
      <ul className="donut-legend">
        {slices.map((s, i) => (
          <li
            key={s.label}
            className={i === active ? 'row on' : 'row'}
            onPointerEnter={() => setActive(i)}
            onPointerLeave={() => setActive(null)}
          >
            <span className="dot" style={{ background: s.color }} />
            <span style={{ flex: 1 }}>{s.label}</span>
            <span className="tnum" style={{ whiteSpace: 'nowrap' }}>
              {formatEur(s.amount)}{' '}
              <span className="muted">· {total > 0 ? `${percent(i)} %` : '—'}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const LIQUIDITY_LABEL: Record<AccountBalance['liquidity_type'], string> = {
  cash: 'Efectivo',
  money_market: 'Fondo monetario',
};

const entityTotal = (a: AccountBalance) => toNumber(a.balance) + toNumber(a.invested);

function entityKind(a: AccountBalance): string {
  if (toNumber(a.invested) > 0) {
    return toNumber(a.balance) > 0 ? 'Inversión + efectivo' : 'Inversión';
  }
  return LIQUIDITY_LABEL[a.liquidity_type];
}

/** Con su propio ojo para el dinero (R.6i) */
export function EntityBars(props: { accounts: AccountBalance[] }) {
  return (
    <MoneyScope id="EntityBars">
      <EntityBarsBody {...props} />
    </MoneyScope>
  );
}

/** Patrimonio por entidad (cada cuenta): azul lo invertido y verde la liquidez, como la maqueta. */
function EntityBarsBody({ accounts }: { accounts: AccountBalance[] }) {
  useMoneyHidden();
  const sorted = [...accounts].sort((a, b) => entityTotal(b) - entityTotal(a));
  const max = Math.max(...sorted.map(entityTotal), 0);
  const width = (amount: string) => `${max > 0 ? ((toNumber(amount) / max) * 100).toFixed(1) : 0}%`;
  return (
    <div className="card panel">
      <h2 className="with-eye">
        Patrimonio por entidad <Eye />
      </h2>
      {sorted.length === 0 ? (
        <p className="muted">Todavía no tienes cuentas.</p>
      ) : (
        sorted.map((a) => (
          <div key={a.id} className="entity">
            <div className="between" style={{ fontSize: 14, gap: 8 }}>
              <span>
                <strong>{a.name}</strong> <span className="muted">· {entityKind(a)}</span>
                {Number(a.interest) !== 0 && (
                  <span className="muted" style={{ fontSize: 12 }}>
                    {' '}
                    · {formatSigned(a.interest)} de intereses (estimados)
                  </span>
                )}
              </span>
              <strong
                className="tnum"
                title={`Invertido ${formatEur(a.invested)} · liquidez ${formatEur(a.balance)}${Number(a.interest) !== 0 ? ` (de ello ${formatEur(a.interest)} de intereses estimados)` : ''}`}
              >
                {formatEur((Number(a.balance) + Number(a.invested)).toFixed(2))}
              </strong>
            </div>
            <div className="track" style={{ height: 10 }}>
              <div style={{ width: width(a.invested), background: 'var(--inv)' }} />
              <div style={{ width: width(a.balance), background: 'var(--liq)' }} />
            </div>
          </div>
        ))
      )}
      <span className="muted" style={{ fontSize: 12 }}>
        Azul = invertido · Verde = efectivo / disponible
      </span>
    </div>
  );
}
