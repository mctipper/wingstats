import { describe, expect, it } from 'vitest';
import { computeBird } from '@/compute/computeHelper';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import { enumerateRolls, fractionWhere } from '@/test-support/enumerateRolls';
import type { BirdConfig, Dice, DiceFace } from '@/types';

/** Builds a minimal bird, overriding only what a case cares about. */
function makeBird(overrides: Partial<BirdConfig> = {}): BirdConfig {
  return {
    name: 'Test Bird',
    wingsearchId: 1,
    expansion: 'Base',
    computeMode: 'roll-any-x-dice',
    diceCount: 5,
    rolls: 1,
    target: 'seed',
    mode: 'multiple',
    ...overrides,
  };
}

const isSeed = (face: DiceFace): boolean => face.foods.includes('seed');
const DICE: Dice[] = [baseGameDice, oceaniaExpansionDice];

describe.each(DICE)('reroll with five $name dice', (dice) => {
  // A reroll repeats until the pool is not "all one unwanted face", which is the
  // same as conditioning on the outcomes that remain.
  const settled = (wanted: (face: DiceFace) => boolean) =>
    enumerateRolls(dice, 5).filter((roll) => !(roll.every((f) => f === roll[0]) && !wanted(roll[0])));
  const hits = (roll: DiceFace[], wanted: (face: DiceFace) => boolean) => roll.filter(wanted).length;

  it.each([false, true])('matches enumeration when oppositeTarget is %s (multiple)', (oppositeTarget) => {
    const wanted = (face: DiceFace) => isSeed(face) !== oppositeTarget;
    const outcomes = settled(wanted);
    const [result] = computeBird(makeBird({ reroll: true, oppositeTarget }), dice);

    expect(result.successProb).toBeCloseTo(fractionWhere(outcomes, (r) => hits(r, wanted) > 0), 12);
    const mean = outcomes.reduce((sum, r) => sum + hits(r, wanted), 0) / outcomes.length;
    expect(result.expectedValue).toBeCloseTo(mean, 12);
    for (let k = 0; k <= 5; k += 1) {
      expect(result.distribution[k]).toBeCloseTo(fractionWhere(outcomes, (r) => hits(r, wanted) === k), 12);
    }
  });

  it('matches enumeration for a single success', () => {
    const [result] = computeBird(makeBird({ reroll: true, mode: 'single' }), dice);
    expect(result.successProb).toBeCloseTo(fractionWhere(settled(isSeed), (r) => r.some(isSeed)), 12);
  });
});

describe('match-x-within-y exact values', () => {
  /**
   * Plays the power roll by roll, holding back matched dice, and returns
   * P(goal reached). Memoised because only the matched count carries forward.
   */
  function chanceOfGoal(diceCount: number, rolls: number, goal: number): number {
    const memo = new Map<string, number>();
    const play = (rollsLeft: number, matched: number): number => {
      if (matched >= goal) return 1;
      if (rollsLeft === 0) return 0;
      const key = `${rollsLeft}:${matched}`;
      let chance = memo.get(key);
      if (chance === undefined) {
        const outcomes = enumerateRolls(baseGameDice, diceCount - matched);
        const total = outcomes.reduce((sum, roll) => sum + play(rollsLeft - 1, matched + roll.filter(isSeed).length), 0);
        chance = total / outcomes.length;
        memo.set(key, chance);
      }
      return chance;
    };
    return play(rolls, 0);
  }

  it.each([
    { diceCount: 5, goal: 3, rolls: 3 },
    { diceCount: 1, goal: 1, rolls: 5 },
    { diceCount: 3, goal: 2, rolls: 2 },
  ])('matches enumeration for $goal of $diceCount dice in $rolls rolls', ({ diceCount, goal, rolls }) => {
    const bird = makeBird({ computeMode: 'match-x-within-y', diceCount, rolls, matchTarget: goal });
    const results = computeBird(bird, baseGameDice);

    expect(results.map((r) => r.stepNumber)).toEqual(Array.from({ length: rolls }, (_, i) => i + 1));
    results.forEach((result, i) => {
      expect(result.successProb).toBeCloseTo(chanceOfGoal(diceCount, i + 1, goal), 12);
    });
  });
});

describe('push-your-luck exact values', () => {
  it('requires every roll to hit, and pays one per roll survived', () => {
    const perRoll = fractionWhere(enumerateRolls(baseGameDice, 3), (roll) => roll.some(isSeed));
    const results = computeBird(makeBird({ computeMode: 'push-your-luck', diceCount: 3, rolls: 4 }), baseGameDice);

    expect(results.map((r) => r.stepNumber)).toEqual([1, 2, 3, 4]);
    results.forEach((result, i) => {
      expect(result.successProb).toBeCloseTo(perRoll ** (i + 1), 12);
      expect(result.expectedValue).toBeCloseTo((i + 1) * perRoll ** (i + 1), 12);
    });
  });
});

// A two-food face counts as both foods: this is intended for unique-foods.
describe.each([
  { computeMode: 'unique-foods' as const, itemsOf: (roll: DiceFace[]) => roll.flatMap((f) => f.foods as unknown[]) },
  { computeMode: 'unique-faces' as const, itemsOf: (roll: DiceFace[]) => roll as unknown[] },
])('$computeMode exact values', ({ computeMode, itemsOf }) => {
  it.each([1, 3, 5])('matches enumeration for %i dice on both dice sets', (diceCount) => {
    const results = computeBird(makeBird({ computeMode, diceCount }), baseGameDice);

    results.forEach((result, i) => {
      const counts = enumerateRolls(DICE[i], diceCount).map((roll) => new Set(itemsOf(roll)).size);
      expect(result.diceType).toBe(DICE[i]);
      expect(result.failureProb).toBe(result.distribution[0]);
      expect(result.successProb).toBeCloseTo(1 - result.distribution[0], 12);
      result.distribution.forEach((prob, k) => {
        expect(prob).toBeCloseTo(fractionWhere(counts, (c) => c === k), 12);
      });
      expect(result.expectedValue).toBeCloseTo(counts.reduce((a, b) => a + b, 0) / counts.length, 12);
    });
  });
});

describe('matchTarget as a threshold', () => {
  const atLeastTwo = fractionWhere(enumerateRolls(baseGameDice, 3), (roll) => roll.filter(isSeed).length >= 2);

  it('applies to a single-roll power', () => {
    const [result] = computeBird(makeBird({ diceCount: 3, matchTarget: 2, mode: 'single' }), baseGameDice);
    expect(result.successProb).toBeCloseTo(atLeastTwo, 12);
  });

  it('applies to the first row when iterating rolls', () => {
    const bird = makeBird({ diceCount: 3, rolls: 3, matchTarget: 2, mode: 'single', iterateRolls: true });
    const [first, second] = computeBird(bird, baseGameDice);
    expect(first.successProb).toBeCloseTo(atLeastTwo, 12);
    expect(second.successProb).toBeGreaterThan(first.successProb);
  });

  it('keeps the reroll on a single five-dice roll', () => {
    const bird = makeBird({ matchTarget: 2, reroll: true });
    const settled = enumerateRolls(baseGameDice, 5).filter(
      (roll) => !(roll.every((f) => f === roll[0]) && !isSeed(roll[0]))
    );
    const [result] = computeBird(bird, baseGameDice);
    expect(result.successProb).toBeCloseTo(fractionWhere(settled, (r) => r.filter(isSeed).length >= 2), 12);
  });
});

describe('matchTarget with oppositeTarget', () => {
  const notSeed = (face: DiceFace) => !isSeed(face);
  const hits = (rolls: DiceFace[]) => rolls.filter(notSeed).length;

  it.each([1, 2])('counts non-selected foods over %i roll(s)', (rolls) => {
    const bird = makeBird({ diceCount: 2, rolls, matchTarget: 2, oppositeTarget: true });
    const [result] = computeBird(bird, baseGameDice);
    // Without withholding, two rolls of two dice score like one roll of four.
    const expected = fractionWhere(enumerateRolls(baseGameDice, 2 * rolls), (r) => hits(r) >= 2);
    expect(result.successProb).toBeCloseTo(expected, 12);
  });

  it('means at least one non-selected die at a target of 1', () => {
    const bird = makeBird({ diceCount: 3, mode: 'single', matchTarget: 1, oppositeTarget: true });
    const [result] = computeBird(bird, baseGameDice);
    expect(result.successProb).toBeCloseTo(fractionWhere(enumerateRolls(baseGameDice, 3), (r) => hits(r) >= 1), 12);
  });

  it('expresses "no target at all" as every die non-selected, worth one success', () => {
    const bird = makeBird({ diceCount: 3, mode: 'single', matchTarget: 3, oppositeTarget: true });
    const [result] = computeBird(bird, baseGameDice);
    const none = fractionWhere(enumerateRolls(baseGameDice, 3), (r) => !r.some(isSeed));
    expect(result.successProb).toBeCloseTo(none, 12);
    expect(result.expectedValue).toBe(result.successProb);
  });

  it('counts non-selected foods in match-x-within-y', () => {
    const bird = makeBird({ computeMode: 'match-x-within-y', diceCount: 3, matchTarget: 2, oppositeTarget: true });
    const [result] = computeBird(bird, baseGameDice);
    const expected = fractionWhere(enumerateRolls(baseGameDice, 3), (r) => hits(r) >= 2);
    expect(result.successProb).toBeCloseTo(expected, 12);
  });
});
