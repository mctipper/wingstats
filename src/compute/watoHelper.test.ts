import { describe, expect, it } from 'vitest';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import {
  computeExactFacesProbability,
  computeFoodConditionsProbability,
  getAvailableFoods,
} from '@/compute/watoHelper';
import { enumerateRolls, fractionWhere } from '@/test-support/enumerateRolls';

describe('watoHelper', () => {
  describe('getAvailableFoods', () => {
    it('excludes nectar for baseGameDice and includes nectar for oceaniaExpansionDice', () => {
      expect(getAvailableFoods(baseGameDice)).toEqual(['seed', 'slug', 'fish', 'cherry', 'rodent']);
      expect(getAvailableFoods(oceaniaExpansionDice)).toEqual([
        'seed',
        'slug',
        'fish',
        'cherry',
        'rodent',
        'nectar',
      ]);
    });
  });

  describe('computeExactFacesProbability', () => {
    it('computes single die probability as 1/6', () => {
      const res = computeExactFacesProbability(baseGameDice, 1, [1, 0, 0, 0, 0, 0]);
      expect(res.valid).toBe(true);
      expect(res.probability).toBeCloseTo(1 / 6, 12);
      expect(res.oneIn).toBeCloseTo(6, 10);
    });

    it('computes 5 dice all-same face probability as (1/6)^5', () => {
      const res = computeExactFacesProbability(baseGameDice, 5, [0, 0, 5, 0, 0, 0]);
      expect(res.valid).toBe(true);
      expect(res.probability).toBeCloseTo(Math.pow(1 / 6, 5), 12);
      expect(res.oneIn).toBeCloseTo(7776, 8);
    });

    it('computes mixed faces multinomial probability', () => {
      // 5 dice: 2 of face 0, 2 of face 1, 1 of face 5 => 5! / (2!2!1!) = 30 ways
      const res = computeExactFacesProbability(oceaniaExpansionDice, 5, [2, 2, 0, 0, 0, 1]);
      expect(res.valid).toBe(true);
      expect(res.probability).toBeCloseTo(30 / 7776, 12);
    });

  });

  describe('computeFoodConditionsProbability', () => {
    it('returns 0 and oneIn = null for impossible combinations', () => {
      // 5 dice: at least 4 fish AND at least 3 rodent is impossible (fish and rodent are disjoint)
      const res = computeFoodConditionsProbability(baseGameDice, 5, [
        { comparator: 'at_least', count: 4, food: 'fish' },
        { comparator: 'at_least', count: 3, food: 'rodent' },
      ]);
      expect(res.valid).toBe(true);
      expect(res.probability).toBe(0);
      expect(res.oneIn).toBeNull();
    });
  });

  describe('computeExactFacesProbability with wildcard dice', () => {
    /** Brute-force chance that each face appears at least as often as requested. */
    const atLeast = (faceCounts: number[], diceCount: number): number =>
      fractionWhere(enumerateRolls(baseGameDice, diceCount), (roll) =>
        baseGameDice.faces.every((face, i) => roll.filter((f) => f === face).length >= faceCounts[i])
      );

    it.each([
      { faceCounts: [1, 0, 0, 0, 0, 0], anything: 1 },
      { faceCounts: [2, 0, 1, 0, 0, 0], anything: 2 },
      { faceCounts: [0, 0, 0, 0, 0, 1], anything: 4 },
      { faceCounts: [0, 0, 0, 0, 0, 0], anything: 3 },
    ])('matches enumeration for $faceCounts plus $anything wildcards', ({ faceCounts, anything }) => {
      const diceCount = anything + faceCounts.reduce((a, b) => a + b, 0);
      const res = computeExactFacesProbability(baseGameDice, diceCount, faceCounts, anything);
      expect(res.valid).toBe(true);
      expect(res.probability).toBeCloseTo(atLeast(faceCounts, diceCount), 12);
    });
  });

  describe('validation failures', () => {
    const faces = [1, 0, 0, 0, 0, 0];
    const seed = { comparator: 'at_least', count: 1, food: 'seed' } as const;

    it.each([
      { label: 'fractional dice count', run: () => computeExactFacesProbability(baseGameDice, 1.5, faces), error: 'Dice count' },
      { label: 'dice count above five on exact faces', run: () => computeExactFacesProbability(baseGameDice, 6, [6, 0, 0, 0, 0, 0]), error: 'Dice count' },
      { label: 'wrong face count length', run: () => computeExactFacesProbability(baseGameDice, 1, [1]), error: 'Expected 6 face counts.' },
      { label: 'fractional face count', run: () => computeExactFacesProbability(baseGameDice, 1, [0.5, 0.5, 0, 0, 0, 0]), error: 'Face counts' },
      { label: 'negative wildcard count', run: () => computeExactFacesProbability(baseGameDice, 1, faces, -1), error: 'Anything count' },
      { label: 'fractional wildcard count', run: () => computeExactFacesProbability(baseGameDice, 2, faces, 0.5), error: 'Anything count' },
      { label: 'too few dice, singular', run: () => computeExactFacesProbability(baseGameDice, 2, faces), error: 'Select 1 more die (1/2 assigned).' },
      { label: 'too many dice, plural', run: () => computeExactFacesProbability(baseGameDice, 1, faces, 2), error: 'Remove 2 dice (3/1 assigned).' },
      { label: 'dice count too low', run: () => computeFoodConditionsProbability(baseGameDice, 0, [seed]), error: 'Dice count' },
      { label: 'dice count too high', run: () => computeFoodConditionsProbability(baseGameDice, 6, [seed]), error: 'Dice count' },
      { label: 'no conditions', run: () => computeFoodConditionsProbability(baseGameDice, 1, []), error: 'At least one food condition' },
      { label: 'negative condition count', run: () => computeFoodConditionsProbability(baseGameDice, 1, [{ ...seed, count: -1 }]), error: 'Condition counts' },
      { label: 'fractional condition count', run: () => computeFoodConditionsProbability(baseGameDice, 1, [{ ...seed, count: 1.5 }]), error: 'Condition counts' },
    ])('rejects a $label', ({ run, error }) => {
      const res = run();
      expect(res).toMatchObject({ valid: false, probability: 0, oneIn: null });
      expect(res.error).toContain(error);
    });
  });
});
