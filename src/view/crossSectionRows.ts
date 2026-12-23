import { formatPercent } from '@/utils';

/** Outcomes rarer than this would print as zero, so they are left out. */
const MIN_SHOWN_PROB = 0.00005;

export interface CrossSectionRows {
  jointRows: Array<[string, string, string]>;
  marginalA: Array<[string, string]>;
  marginalB: Array<[string, string]>;
}

/**
 * Turns a joint hit distribution `dp[first][second]` into table rows. Every cell
 * is visited: one die can match both foods, so the two counts may together
 * exceed the number of dice.
 */
export function buildCrossSectionRows(dp: number[][], firstLabel: string, secondLabel: string): CrossSectionRows {
  const sum = (values: number[]) => values.reduce((total, prob) => total + prob, 0);

  const jointRows: CrossSectionRows['jointRows'] = [];
  dp.forEach((row, i) => {
    row.forEach((prob, j) => {
      if (prob >= MIN_SHOWN_PROB) jointRows.push([`${i} ${firstLabel}`, `${j} ${secondLabel}`, formatPercent(prob)]);
    });
  });

  const marginal = (totals: number[], label: string): Array<[string, string]> =>
    totals.flatMap((prob, k): Array<[string, string]> =>
      prob >= MIN_SHOWN_PROB ? [[`${k} ${label}`, formatPercent(prob)]] : []
    );

  return {
    jointRows,
    marginalA: marginal(dp.map(sum), firstLabel),
    marginalB: marginal(dp.map((_, j) => sum(dp.map((row) => row[j]))), secondLabel),
  };
}
