import { useEffect, useMemo, useState, type PointerEvent, type ReactNode } from 'react';
import { api, errorMessage, type Account, type ChartRange, type InvestmentChart } from '../api';
import { onDataChanged } from '../events';
import { formatDate, formatEur, formatPercent, formatSigned } from '../format';
import { useMoneyHidden } from '../privacy';
import { Eye, MoneyScope } from './MoneyScope';

/**
 * Gráfico de Inversiones (R.6g): lo ganado o perdido en un periodo, con selector de cuenta y de
 * periodo. Dibuja la ganancia acumulada desde el inicio del periodo (empieza en 0), no el valor:
 * así una compra no parece una subida. Verde por encima de 0 y rojo por debajo.
 * La cuenta y el periodo elegidos se guardan en el navegador.
 */

const RANGES: { key: ChartRange; label: string; phrase: string }[] = [
  { key: 'day', label: 'Hoy', phrase: 'hoy' },
  { key: 'week', label: 'Semana', phrase: 'esta semana' },
  { key: 'month', label: 'Mes', phrase: 'este mes' },
  { key: 'year', label: 'Año', phrase: 'este año' },
  { key: 'all', label: 'Todo', phrase: 'desde el principio' },
];

const STORAGE = 'caudal.investments.chart';
type Choice = { range: ChartRange; account: number | null };

function loadChoice(): Choice {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as Choice | null;
    if (saved && RANGES.some((r) => r.key === saved.range)) {
      return {
        range: saved.range,
        account: typeof saved.account === 'number' ? saved.account : null,
      };
    }
  } catch {
    // Valor raro guardado: se usa lo de por defecto
  }
  return { range: 'month', account: null };
}

function saveChoice(choice: Choice) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(choice));
  } catch {
    // Sin almacenamiento (navegación privada): vale solo para esta visita
  }
}

// Medidas internas del SVG (se estira a lo ancho)
const W = 600;
const H = 200;
const PAD = 8;

/** Con su propio ojo para el dinero (R.6i) */
export function InvestmentChartCard(props: Parameters<typeof InvestmentChartCardBody>[0]) {
  return (
    <MoneyScope id="InvestmentChartCard">
      <InvestmentChartCardBody {...props} />
    </MoneyScope>
  );
}

function InvestmentChartCardBody({
  accounts,
  longTerm,
  children,
}: {
  accounts: Account[];
  longTerm: boolean;
  /** Lo que va debajo del gráfico para la cuenta elegida (las posiciones, R.6h) */
  children?: (accountId: number | null) => ReactNode;
}) {
  useMoneyHidden();
  const [choice, setChoice] = useState<Choice>(loadChoice);
  // Si la cuenta guardada ya no existe, «Todas»
  const account = accounts.some((a) => a.id === choice.account) ? choice.account : null;
  const [data, setData] = useState<InvestmentChart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => onDataChanged(() => setReload((n) => n + 1)), []);

  useEffect(() => {
    let cancelled = false;
    api
      .investmentChart(choice.range, account, longTerm)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
        setHover(null);
      })
      .catch((err: unknown) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [choice.range, account, longTerm, reload]);

  function change(next: Choice) {
    setChoice(next);
    saveChoice(next);
  }

  const geometry = useMemo(
    () => (data ? layout(data.points.map((p) => Number(p.gain))) : null),
    [data],
  );
  const range = RANGES.find((r) => r.key === choice.range) ?? RANGES[2];
  const shown = data && hover !== null ? data.points[hover] : null;
  const gain = shown ? shown.gain : (data?.gain ?? '0');
  const good = Number(gain) >= 0;
  const last = data && data.points.length > 0 ? data.points[data.points.length - 1] : null;
  const value = shown ? shown.value : last?.value;

  function onMove(event: PointerEvent<SVGSVGElement>) {
    if (!data || data.points.length < 2) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * W;
    const step = (W - 2 * PAD) / (data.points.length - 1);
    setHover(Math.max(0, Math.min(data.points.length - 1, Math.round((x - PAD) / step))));
  }

  return (
    <section className="card panel inv-chart">
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="with-eye">
            <strong className="num" style={{ fontSize: 30 }} aria-live="polite">
              {!data ? '…' : value === undefined ? '—' : formatEur(value)}
            </strong>
            <Eye />
          </span>
          {data && last && (
            <span
              className="tnum"
              style={{ fontSize: 14, fontWeight: 600, color: good ? 'var(--good)' : 'var(--bad)' }}
            >
              {good ? '▲' : '▼'} {formatSigned(gain)}
              {!shown &&
                data.gain_pct != null &&
                ` (${formatPercent(data.gain_pct, { signed: true })})`}
              <span className="muted" style={{ fontWeight: 400 }}>
                {' '}
                {shown ? `· ${pointLabel(shown)}` : range.phrase}
              </span>
            </span>
          )}
        </div>
        <div className="field" style={{ margin: 0, minWidth: 170 }}>
          <label htmlFor="chart-account" className="sr-only">
            Cuenta
          </label>
          <select
            id="chart-account"
            value={account ?? ''}
            onChange={(e) =>
              change({ ...choice, account: e.target.value === '' ? null : Number(e.target.value) })
            }
          >
            <option value="">Todas las cuentas</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="seg" role="group" aria-label="Periodo">
        {RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            className={r.key === choice.range ? 'on' : undefined}
            aria-pressed={r.key === choice.range}
            onClick={() => change({ ...choice, range: r.key })}
          >
            {r.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {data && data.points.length < 2 && (
        <p className="muted" style={{ margin: 0 }}>
          {data.points.length === 0
            ? 'Todavía no hay operaciones en esta cuenta.'
            : 'Aún no hay datos para este periodo.'}
        </p>
      )}
      {data && geometry && data.points.length >= 2 && (
        <>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="inv-chart-svg"
            role="img"
            aria-label={`Ganancia acumulada ${range.phrase}: ${formatSigned(data.gain)}`}
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <clipPath id="chart-above">
                <rect x="0" y="0" width={W} height={geometry.zero} />
              </clipPath>
              <clipPath id="chart-below">
                <rect x="0" y={geometry.zero} width={W} height={H - geometry.zero} />
              </clipPath>
            </defs>
            <path
              d={geometry.area}
              fill="var(--good)"
              opacity="0.12"
              clipPath="url(#chart-above)"
            />
            <path d={geometry.area} fill="var(--bad)" opacity="0.12" clipPath="url(#chart-below)" />
            <line
              x1="0"
              x2={W}
              y1={geometry.zero}
              y2={geometry.zero}
              stroke="var(--line)"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={geometry.line}
              fill="none"
              stroke="var(--good)"
              strokeWidth="2.5"
              clipPath="url(#chart-above)"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
            <path
              d={geometry.line}
              fill="none"
              stroke="var(--bad)"
              strokeWidth="2.5"
              clipPath="url(#chart-below)"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
            {hover !== null && (
              <line
                x1={geometry.xs[hover]}
                x2={geometry.xs[hover]}
                y1="0"
                y2={H}
                stroke="var(--muted)"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
          <div className="between muted" style={{ fontSize: 12 }}>
            <span>{pointLabel(data.points[0])}</span>
            <span>{pointLabel(data.points[data.points.length - 1])}</span>
          </div>
          {data.intraday ? (
            <span className="muted" style={{ fontSize: 12 }}>
              {choice.range === 'day'
                ? 'Desde el cierre anterior, un punto cada 10 minutos.'
                : 'Últimos 5 días con mercado, un punto cada hora.'}{' '}
              Precios de Yahoo con unos 15 minutos de retraso: pueden diferir un poco de los del
              broker.
              {data.missing.length > 0 &&
                ` Sin cotización ahora mismo: ${data.missing.join(', ')} (cuenta con su último cierre).`}
            </span>
          ) : (
            choice.range === 'day' && (
              <span className="muted" style={{ fontSize: 12 }}>
                Respecto al cierre de ayer. Yahoo no ha dado la cotización de hoy: prueba en un
                rato.
              </span>
            )
          )}
        </>
      )}
      {children?.(account)}
    </section>
  );
}

/** Coordenadas de la línea, del área hasta 0 y de la línea del 0 */
function layout(values: number[]) {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;
  const y = (v: number) => PAD + ((max - v) / span) * (H - 2 * PAD);
  const step = values.length > 1 ? (W - 2 * PAD) / (values.length - 1) : 0;
  const xs = values.map((_, i) => PAD + i * step);
  const zero = y(0);
  const line = values
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${xs[i].toFixed(1)},${y(v).toFixed(1)}`)
    .join(' ');
  const area = `${line} L${xs[xs.length - 1].toFixed(1)},${zero.toFixed(1)} L${xs[0].toFixed(1)},${zero.toFixed(1)} Z`;
  return { xs, zero, line, area };
}

const TIME = new Intl.DateTimeFormat('es-ES', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Madrid',
});
const WEEKDAY = new Intl.DateTimeFormat('es-ES', { weekday: 'short', timeZone: 'Europe/Madrid' });

/** «03/12/2026», o con hora si el punto la tiene: «mié 03/12 · 10:20» */
function pointLabel(point: { date: string; time: string | null }): string {
  if (!point.time) return formatDate(point.date);
  const moment = new Date(point.time);
  const [, month, day] = point.date.split('-');
  return `${WEEKDAY.format(moment)} ${day}/${month} · ${TIME.format(moment)}`;
}
