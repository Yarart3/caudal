import { useEffect, useState } from 'react';
import { api } from '../api';
import { onDataChanged } from '../events';

/** Cuántos movimientos quedan por revisar. Se actualiza cuando cambian los datos. */
export function useReviewCount(): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => {
      api
        .transactions({ status: 'review', limit: 0 })
        .then((page) => alive && setCount(page.total))
        .catch(() => undefined); // el contador no es imprescindible
    };
    load();
    const off = onDataChanged(load);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return count;
}
