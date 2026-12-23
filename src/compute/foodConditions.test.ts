import { describe, expect, it } from 'vitest';
import { computeFoodConditionsProbability, formatFaceLabel, multinomialProbability, type FoodCondition } from '@/compute/watoHelper';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import { enumerateRolls, fractionWhere } from '@/test-support/enumerateRolls';

describe.each([baseGameDice, oceaniaExpansionDice])('computeFoodConditionsProbability on $name dice', (dice) => {
  const cases: Array<{ diceCount: number; conditions: FoodCondition[] }> = [
    { diceCount: 4, conditions: [{ comparator: 'at_least', count: 2, food: 'seed' }] },
    { diceCount: 5, conditions: [{ comparator: 'exactly', count: 0, food: 'slug' }] },
    {
      diceCount: 5,
      conditions: [
        { comparator: 'at_least', count: 2, food: 'seed' },
        { comparator: 'exactly', count: 1, food: 'slug' },
        { comparator: 'at_least', count: 1, food: 'fish' },
      ],
    },
  ];

  it.each(cases)('matches enumeration for case %#', ({ diceCount, conditions }) => {
    const expected = fractionWhere(enumerateRolls(dice, diceCount), (roll) =>
      conditions.every(({ comparator, count, food }) => {
        const found = roll.filter((f) => f.foods.includes(food)).length;
        return comparator === 'at_least' ? found >= count : found === count;
      })
    );
    const result = computeFoodConditionsProbability(dice, diceCount, conditions);

    expect(result.probability).toBeCloseTo(expected, 12);
    expect(result.oneIn).toBeCloseTo(1 / expected, 8);
  });
});

describe('WATO helpers', () => {
  it('counts every ordering of a face composition', () => {
    // 3!/(2!1!) = 3 orderings out of 6^3.
    expect(multinomialProbability(3, [2, 1, 0, 0, 0, 0], 6)).toBeCloseTo(3 / 216, 12);
  });

  it('labels a face by its foods', () => {
    expect(formatFaceLabel({ foods: ['seed'] })).toBe('seed');
    expect(formatFaceLabel({ foods: ['seed', 'slug'] })).toBe('seed + slug');
  });
});
