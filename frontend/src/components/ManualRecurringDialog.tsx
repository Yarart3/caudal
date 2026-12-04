import { useState, type FormEvent } from 'react';
import { api, errorMessage, type ManualRecurringIn, type RecurringPayment } from '../api';
import { notifyDataChanged } from '../events';
import { parseEsAmount, todayIso, toEsAmount } from '../format';
import { useLookups } from '../hooks/useLookups';
import { CategorySelect } from './CategorySelect';
import { Modal } from './Modal';

/**
 * Añadir, editar o borrar un pago recurrente (R.6o). Los apuntados a mano se cambian tal cual.
 * Uno detectado no se guarda en ninguna parte (sale de los movimientos): al editarlo se crea uno
 * a mano con esos datos y el detectado se oculta; al borrarlo, solo se oculta.
 */
export function ManualRecurringDialog({
  item,
  accountId,
  remove = false,
  onClose,
}: {
  /** El que se edita (a mano o detectado); sin él, uno nuevo */
  item?: RecurringPayment;
  /** La cuenta elegida arriba en Movimientos: la de por defecto al añadir */
  accountId: number | null;
  /** Abrir directamente en «¿Borrar?» (la papelera de la lista) */
  remove?: boolean;
  onClose: () => void;
}) {
  const { lookups } = useLookups();
  const [name, setName] = useState(item?.description ?? '');
  const [amount, setAmount] = useState(item ? toEsAmount(item.amount) : '');
  const [frequency, setFrequency] = useState<'monthly' | 'annual'>(item?.frequency ?? 'monthly');
  // Detectado: el último cobro marca el día; a mano: su primer cobro
  const [startDate, setStartDate] = useState(
    item ? (item.manual_id != null ? item.first_date : item.last_date) : todayIso(),
  );
  const [account, setAccount] = useState<number | null>(item ? item.account_id : accountId);
  const [category, setCategory] = useState<number | null>(item?.category_id ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(remove);

  const parsed = parseEsAmount(amount);
  const spending = lookups?.accounts.filter((a) => a.kind !== 'investment') ?? [];

  async function act(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      notifyDataChanged();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === '') return setError('Ponle un nombre');
    if (parsed === null) return setError('El importe no es válido (por ejemplo, 9,99)');
    if (startDate === '') return setError('Elige la fecha del primer cobro');
    const body: ManualRecurringIn = {
      name: name.trim(),
      amount: parsed,
      frequency,
      start_date: startDate,
      account_id: account,
      category_id: category,
    };
    const id = item?.manual_id;
    void act(() =>
      id != null
        ? api.updateManualRecurring(id, body)
        : api.createManualRecurring(item ? { ...body, replaces: item.key } : body),
    );
  }

  const detected = item !== undefined && item.manual_id == null;
  if (confirmDelete && item) {
    const id = item.manual_id;
    return (
      <Modal title="Borrar pago recurrente" onClose={onClose}>
        <p>
          ¿Borrar «{item.description}» de tus pagos recurrentes? Solo se quita de la lista: tus
          movimientos no cambian.
          {detected &&
            ' Lo detectó Caudal: se oculta y, si te equivocas, abajo de la tarjeta puedes volver a enseñarlo.'}
        </p>
        {error && (
          <span className="err" role="alert">
            {error}
          </span>
        )}
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={() =>
              act(() => (id != null ? api.deleteManualRecurring(id) : api.hideRecurring(item.key)))
            }
          >
            {busy ? 'Borrando…' : 'Borrar'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => (remove ? onClose() : setConfirmDelete(false))}
          >
            Cancelar
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={item ? 'Editar pago recurrente' : 'Añadir pago recurrente'} onClose={onClose}>
      <form className="panel-form" onSubmit={handleSubmit} noValidate>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          Para lo que Caudal no detecta solo (hacen falta 3 meses seguidos de extractos) o que pagas
          desde una cuenta que no importas. Se suma al total al mes.
        </p>
        <div className="grid2">
          <div className="field span2">
            <label htmlFor="rec-nombre">Nombre</label>
            <input
              id="rec-nombre"
              type="text"
              maxLength={80}
              placeholder="Ej. Gimnasio"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rec-importe">Importe (€)</label>
            <input
              id="rec-importe"
              type="text"
              inputMode="decimal"
              placeholder="9,99"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rec-frecuencia">Cada cuánto</label>
            <select
              id="rec-frecuencia"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as 'monthly' | 'annual')}
            >
              <option value="monthly">Cada mes</option>
              <option value="annual">Cada año</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="rec-inicio">Primer cobro</label>
            <input
              id="rec-inicio"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rec-cuenta">Cuenta</label>
            <select
              id="rec-cuenta"
              value={account ?? ''}
              onChange={(e) => setAccount(e.target.value === '' ? null : Number(e.target.value))}
            >
              <option value="">Ninguna en concreto</option>
              {spending.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field span2">
            <label htmlFor="rec-categoria">Categoría</label>
            <CategorySelect
              id="rec-categoria"
              categories={lookups?.categories ?? []}
              value={category}
              onChange={setCategory}
              emptyLabel="Sin categoría"
            />
          </div>
        </div>
        {error && (
          <span className="err" role="alert">
            {error}
          </span>
        )}
        <div className="between">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Guardando…' : item ? 'Guardar cambios' : 'Añadir'}
          </button>
          {item && (
            <button
              type="button"
              className="link-btn danger"
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
            >
              Borrar
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
