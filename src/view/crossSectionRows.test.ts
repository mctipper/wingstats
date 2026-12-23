import { describe, expect, it } from 'vitest';
import { buildCrossSectionRows } from '@/view/crossSectionRows';
import { ProbabilityHelper } from '@/compute/probabilityHelper';
import { baseGameDice } from '@/constants/dice';
import type { BirdConfig } from '@/types';

/** Adds up the formatted percentages in the last column. */
const total = (rows: string[][]) => rows.reduce((sum, row) => sum + parseFloat(row[row.length - 1]), 0);

describe('buildCrossSectionRows', () => {
  // Seed and slug share a face on the base dice, so counts can exceed the pool.
  const dp = ProbabilityHelper.computeJointDistribution(baseGameDice, 'seed', 'slug', 5, { reroll: false } as BirdConfig);
  const rows = buildCrossSectionRows(dp, 'SEED', 'SLUG');

  it('keeps outcomes where the two counts exceed the number of dice', () => {
    expect(rows.jointRows.map(([a, b]) => `${a}, ${b}`)).toContain('5 SEED, 5 SLUG');
  });

  it('accounts for the whole probability in every table', () => {
    // Tolerance covers two-decimal rounding and the omitted negligible rows.
    for (const table of [rows.jointRows, rows.marginalA, rows.marginalB]) {
      expect(total(table)).toBeCloseTo(100, 0);
    }
  });

  it('takes the first marginal along rows and the second along columns', () => {
    const { marginalA, marginalB } = buildCrossSectionRows(
      [
        [0.1, 0.2],
        [0.3, 0.4],
      ],
      'A',
      'B'
    );
    expect(marginalA).toEqual([['0 A', '30.00%'], ['1 A', '70.00%']]);
    expect(marginalB).toEqual([['0 B', '40.00%'], ['1 B', '60.00%']]);
  });

  it('omits outcomes too rare to display', () => {
    expect(buildCrossSectionRows([[1, 0.00001]], 'A', 'B').jointRows).toEqual([['0 A', '0 B', '100.00%']]);
  });
});
