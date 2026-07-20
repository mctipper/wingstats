export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'item';
}

export function getBirdAnchorId(birdname: string): string {
  return `${slugify(birdname)}`;
}

export function formatPercent(value: number | undefined): string {
  if (typeof value !== 'number' || !isFinite(value)) return '0.00%';
  const clamped = Math.max(0, Math.min(1, value));
  if (clamped >= 1) return '100.00%';
  const percent = clamped * 100;
  if (percent >= 1) return `${percent.toFixed(2)}%`;
  let temp = percent;
  let zeros = 0;
  while (temp > 0 && Math.floor(temp * 10) === 0 && zeros < 15) {
    zeros += 1;
    temp *= 10;
  }
  const decimals = Math.max(2, zeros + 2);
  return `${percent.toFixed(decimals)}%`;
}

export function getColumnWidths(root: HTMLElement): Record<string, number> {
  const table = root.querySelector('table') as HTMLTableElement | null;
  if (!table) return { bird: 180, expansion: 140, strategy: 260, dice: 120, ev: 120, success: 140 };

  const widths = { bird: 180, expansion: 140, strategy: 260, dice: 120, ev: 120, success: 140 };
  const rows = Array.from(table.querySelectorAll('tbody tr')) as HTMLTableRowElement[];

  rows.forEach((row) => {
    const cells = Array.from(row.querySelectorAll('td')) as HTMLTableCellElement[];
    cells.forEach((cell, index) => {
      const key = ['bird', 'expansion', 'strategy', 'dice', 'ev', 'success'][index];
      if (!key) return;
      const measured = cell.getBoundingClientRect().width;
      if (measured > 0) widths[key as keyof typeof widths] = Math.max(widths[key as keyof typeof widths], Math.ceil(measured));
    });
  });

  return widths;
}
