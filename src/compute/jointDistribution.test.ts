import { describe, expect, it } from 'vitest';
import { ProbabilityHelper } from '@/compute/probabilityHelper';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import { enumerateRolls, fractionWhere } from '@/test-support/enumerateRolls';
import type { BirdConfig, DiceFace, Food } from '@/types';

const PAIRS: Array<[Food, Food]> = [
  ['seed', 'slug'],
  ['fish', 'rodent'],
  ['nectar', 'seed'],
];

describe.each([baseGameDice, oceaniaExpansionDice])('computeJointDistribution on $name dice', (dice) => {
  describe.each(PAIRS)('for %s and %s', (first, second) => {
    const isTarget = (face: DiceFace) => face.foods.includes(first) || face.foods.includes(second);
    const count = (roll: DiceFace[], food: Food) => roll.filter((f) => f.foods.includes(food)).length;

    it.each([
      { reroll: false, oppositeTarget: false },
      { reroll: true, oppositeTarget: false },
      { reroll: true, oppositeTarget: true },
    ])('matches enumeration (reroll $reroll, opposite $oppositeTarget)', ({ reroll, oppositeTarget }) => {
      // A reroll discards pools showing one identical unwanted face.
      const outcomes = enumerateRolls(dice, 5).filter(
        (roll) => !(reroll && roll.every((f) => f === roll[0]) && isTarget(roll[0]) === oppositeTarget)
      );
      const dp = ProbabilityHelper.computeJointDistribution(dice, first, second, 5, { reroll, oppositeTarget } as BirdConfig);

      dp.forEach((row, i) => {
        row.forEach((prob, j) => {
          expect(prob).toBeCloseTo(fractionWhere(outcomes, (r) => count(r, first) === i && count(r, second) === j), 12);
        });
      });
    });
  });
});

describe('rerolledDistribution', () => {
  it('removes the reroll mass from the zero bucket and renormalises', () => {
    const dist = ProbabilityHelper.rerolledDistribution(2, 0.5, 0.2);
    expect(dist[0]).toBeCloseTo(0.0625, 12);
    expect(dist[1]).toBeCloseTo(0.625, 12);
    expect(dist[2]).toBeCloseTo(0.3125, 12);
  });

  // A mass of 1 would mean every roll is rerolled for ever.
  it.each([0, -0.1, 1])('leaves the distribution alone for a reroll mass of %s', (mass) => {
    expect(ProbabilityHelper.rerolledDistribution(2, 0.5, mass)).toEqual([0.25, 0.5, 0.25]);
  });
});
