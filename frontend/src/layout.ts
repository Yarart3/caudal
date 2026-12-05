// Ajustes → Pantallas (R.6m): qué tarjetas tiene cada pantalla, cuáles se ven y en qué orden.
// Lo elegido se guarda en el servidor (GET/PUT /api/layout), así es igual en el móvil y en el
// ordenador. Aquí está el orden «de fábrica»; lo que Gerard quitó en la R.6 sale oculto, pero
// sigue en la app y se puede volver a poner. «Dinero en cuentas» y «Tasa de ahorro» salieron de
// Movimientos (R.6o): el dinero va en Patrimonio, y la tasa, dentro de «Ahorro este mes».

/** «barra» no es una pantalla: es el orden de las pestañas de la barra lateral (R.6o) */
export type Screen = 'patrimonio' | 'movimientos' | 'inversiones' | 'barra';

/** kpi: en la fila de indicadores. El resto, de una rejilla de 6 columnas. */
export type Size = 'kpi' | 'full' | 'two-thirds' | 'half' | 'third';

export type BlockDef = { id: string; label: string; size: Size; visible: boolean };

export type BlockChoice = { id: string; visible: boolean };
export type SavedLayout = Partial<Record<Screen, BlockChoice[]>>;

export const SCREENS: { screen: Screen; title: string; blocks: BlockDef[] }[] = [
  {
    screen: 'patrimonio',
    title: 'Patrimonio',
    blocks: [
      { id: 'neto', label: 'Patrimonio neto', size: 'kpi', visible: true },
      { id: 'liquidez', label: 'Liquidez', size: 'kpi', visible: true },
      { id: 'inversiones', label: 'Inversiones', size: 'kpi', visible: true },
      { id: 'ahorro', label: 'Ahorro este mes', size: 'kpi', visible: true },
      { id: 'evolucion', label: 'Evolución del patrimonio', size: 'two-thirds', visible: true },
      { id: 'entidades', label: 'Patrimonio por entidad', size: 'third', visible: true },
      { id: 'reparto', label: 'Reparto por tipo', size: 'half', visible: true },
      { id: 'objetivo', label: 'Objetivo de patrimonio', size: 'half', visible: false },
    ],
  },
  {
    screen: 'movimientos',
    title: 'Movimientos',
    blocks: [
      { id: 'ingresos', label: 'Ingresos del mes', size: 'kpi', visible: true },
      { id: 'gastos', label: 'Gastos del mes', size: 'kpi', visible: true },
      { id: 'balance', label: 'Balance del mes', size: 'kpi', visible: true },
      { id: 'recurrentes', label: 'Pagos recurrentes', size: 'kpi', visible: true },
      { id: 'ingresos-gastos', label: 'Ingresos vs gastos', size: 'two-thirds', visible: true },
      { id: 'categorias', label: 'Gastos e ingresos por categoría', size: 'third', visible: true },
      { id: 'presupuestos', label: 'Presupuestos del mes', size: 'half', visible: false },
      { id: 'avisos', label: 'Avisos', size: 'half', visible: false },
      { id: 'prevision', label: 'Previsión de gasto', size: 'full', visible: false },
      { id: 'tabla', label: 'Lista de movimientos', size: 'full', visible: true },
    ],
  },
  {
    screen: 'inversiones',
    title: 'Inversiones',
    blocks: [
      { id: 'valor', label: 'Valor de las inversiones', size: 'kpi', visible: true },
      { id: 'plusvalia', label: 'Plusvalía', size: 'kpi', visible: true },
      { id: 'tir', label: 'Rentabilidad anual (TIR)', size: 'kpi', visible: true },
      { id: 'aportado', label: 'Aportado en 12 meses', size: 'kpi', visible: true },
      { id: 'grafico', label: 'Gráfico y posiciones', size: 'full', visible: true },
      { id: 'aportaciones', label: 'Aportaciones', size: 'third', visible: true },
      { id: 'rentabilidad', label: 'Rentabilidad por año', size: 'third', visible: true },
      { id: 'riesgo', label: 'Riesgo y costes', size: 'third', visible: true },
      { id: 'indexado', label: '¿Y si todo fuera a un indexado?', size: 'half', visible: false },
      { id: 'dividendos', label: 'Dividendos', size: 'half', visible: false },
      { id: 'ganancias', label: 'Ganancias por año', size: 'full', visible: false },
      { id: 'operaciones', label: 'Operaciones', size: 'full', visible: true },
      { id: 'productos', label: 'Productos', size: 'full', visible: true },
      { id: 'importar', label: 'Importar historial', size: 'full', visible: true },
      { id: 'cuentas', label: 'Cuentas de inversión', size: 'full', visible: true },
    ],
  },
  {
    // R.6o: solo se ordenan, no se ocultan (si no, no se podría volver a Ajustes)
    screen: 'barra',
    title: 'Barra lateral',
    blocks: [
      { id: 'patrimonio', label: 'Patrimonio', size: 'full', visible: true },
      { id: 'movimientos', label: 'Movimientos', size: 'full', visible: true },
      { id: 'inversiones', label: 'Inversiones', size: 'full', visible: true },
      { id: 'ajustes', label: 'Ajustes', size: 'full', visible: true },
    ],
  },
];

/**
 * Las tarjetas de una pantalla en el orden elegido. Lo guardado manda; una tarjeta nueva (que
 * no estaba cuando se guardó) va detrás de la que tenía delante en el orden de fábrica, con su
 * visibilidad de fábrica; una que ya no existe se ignora.
 */
export function resolveLayout(screen: Screen, saved: SavedLayout | null): BlockDef[] {
  const defaults = SCREENS.find((s) => s.screen === screen)?.blocks ?? [];
  const choices = saved?.[screen];
  if (!choices) return defaults;
  const byId = new Map(defaults.map((b) => [b.id, b]));
  const result: BlockDef[] = [];
  for (const choice of choices) {
    const def = byId.get(choice.id);
    if (def && !result.some((b) => b.id === def.id))
      result.push({ ...def, visible: choice.visible });
  }
  defaults.forEach((def, i) => {
    if (result.some((b) => b.id === def.id)) return;
    const before = defaults[i - 1];
    const at = before ? result.findIndex((b) => b.id === before.id) : -1;
    result.splice(at + 1, 0, def);
  });
  return result;
}
