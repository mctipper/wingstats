/*
it changes "push-your-luck" to "Push Your Luck"
*/
export function camelCaseDisplay(value: string): string {
  const splitValue: string[] = value.split(/[\s_-]+/);
  return splitValue.map((s, _) => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');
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

