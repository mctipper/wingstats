import { describe, expect, it } from 'vitest';
import birdsData from '@/data/birds.json';
import { computeBird } from '@/compute/computeHelper';
import { baseGameDice } from '@/constants/dice';
import { enumerateRolls, fractionWhere } from '@/test-support/enumerateRolls';
import type { BirdConfig, DiceFace } from '@/types';

const yellowhead = (birdsData as BirdConfig[]).find((b) => b.name === 'Yellowhead') as BirdConfig;
const isSlug = (face: DiceFace): boolean => face.foods.includes('slug');

/** Hit counts of every five-dice roll that survives the reroll rule. */
const settledHits = enumerateRolls(baseGameDice, 5)
  .filter((roll) => !(roll.every((f) => f === roll[0]) && !isSlug(roll[0])))
  .map((roll) => roll.filter(isSlug).length);

describe('reroll when summing across rolls (Yellowhead)', () => {
  it('rerolls each full pool that shows one identical non-target face', () => {
    const [result] = computeBird(yellowhead, baseGameDice);
    const perRoll = [0, 1, 2, 3, 4, 5].map((k) => fractionWhere(settledHits, (h) => h === k));

    result.distribution.forEach((prob, total) => {
      const expected = perRoll.reduce((sum, a, k) => sum + a * (perRoll[total - k] ?? 0), 0);
      expect(prob).toBeCloseTo(expected, 12);
    });
    expect(result.rerollApplied).toBe(true);
  });

  it('matches a roll-by-roll play-through when withholding', () => {
    // Only a full five-dice pool can reroll; smaller pools are rolled as they fall.
    const expected = new Array(6).fill(0);
    for (const first of settledHits) {
      // Scoring nothing leaves all five dice, so that second roll can reroll too.
      const rest = first === 0 ? settledHits : enumerateRolls(baseGameDice, 5 - first).map((r) => r.filter(isSlug).length);
      for (const second of rest) expected[first + second] += 1 / settledHits.length / rest.length;
    }
    const [result] = computeBird({ ...yellowhead, withholdSuccess: true }, baseGameDice);
    result.distribution.forEach((prob, k) => expect(prob).toBeCloseTo(expected[k], 10));
  });

  it('does not reroll a pool that has shrunk through withholding', () => {
    const bird = { ...yellowhead, withholdSuccess: true };
    const [withReroll] = computeBird(bird, baseGameDice);
    const [without] = computeBird({ ...bird, reroll: false }, baseGameDice);
    // Scoring nothing means both rolls used the full pool, so both were conditioned.
    expect(withReroll.distribution[0]).toBeCloseTo(fractionWhere(settledHits, (h) => h === 0) ** 2, 12);
    expect(withReroll.distribution[0]).toBeLessThan(without.distribution[0]);
  });
});
