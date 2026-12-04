import { useMoneyHidden } from '../privacy';
import { Eye, MoneyScope } from './MoneyScope';

/** Una cifra o una función que la escribe (con dinero: se llama dentro de la tarjeta, R.6i). */
type Text = string | (() => string);

/**
 * Tarjeta de indicador: etiqueta, cifra grande y una línea de explicación (maqueta). Si la cifra
 * o la explicación llevan dinero, se pasan como función y la tarjeta tiene su propio ojo.
 */
export function Kpi(props: { label: string; value: Text; hint: Text; color?: string }) {
  const money = typeof props.value === 'function' || typeof props.hint === 'function';
  return money ? (
    <MoneyScope id={`kpi-${props.label}`}>
      <KpiBody {...props} eye />
    </MoneyScope>
  ) : (
    <KpiBody {...props} eye={false} />
  );
}

function KpiBody({
  label,
  value,
  hint,
  color = 'var(--ink)',
  eye,
}: {
  label: string;
  value: Text;
  hint: Text;
  color?: string;
  eye: boolean;
}) {
  useMoneyHidden();
  const show = (text: Text) => (typeof text === 'function' ? text() : text);
  return (
    <div className="card panel kpi">
      <span className="between" style={{ minHeight: 0 }}>
        <span className="muted kpi-label">{label}</span>
        {eye && <Eye />}
      </span>
      <span className="num kpi-value" style={{ color }}>
        {show(value)}
      </span>
      <span className="muted kpi-hint">{show(hint)}</span>
    </div>
  );
}
