import { describe, expect, it } from 'vitest';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import {
  computeExactFacesProbability,
  computeFoodConditionsProbability,
  getAvailableFoods,
} from '@/compute/watoHelper';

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

    it('returns validation error when face counts do not sum to diceCount', () => {
      const under = computeExactFacesProbability(baseGameDice, 5, [1, 1, 0, 0, 0, 0]);
      expect(under.valid).toBe(false);
      expect(under.error).toContain('3 more');

      const over = computeExactFacesProbability(baseGameDice, 3, [2, 2, 0, 0, 0, 0]);
      expect(over.valid).toBe(false);
      expect(over.error).toContain('Remove 1');
    });

    it('returns validation error for out-of-range diceCount or negative face counts', () => {
      expect(computeExactFacesProbability(baseGameDice, 0, [0, 0, 0, 0, 0, 0]).valid).toBe(false);
      expect(computeExactFacesProbability(baseGameDice, 6, [6, 0, 0, 0, 0, 0]).valid).toBe(false);
      expect(computeExactFacesProbability(baseGameDice, 2, [3, -1, 0, 0, 0, 0]).valid).toBe(false);
    });
  });

  describe('computeFoodConditionsProbability', () => {
    it('computes at_least single food with dual-food matching on Base dice (seed + slug)', () => {
      // On Base dice, faces with seed are face 0 (seed) and face 5 (seed + slug) => p = 2/6 = 1/3
      // At least 1 seed on 1 die = 1/3
      const oneDie = computeFoodConditionsProbability(baseGameDice, 1, [
        { comparator: 'at_least', count: 1, food: 'seed' },
      ]);
      expect(oneDie.valid).toBe(true);
      expect(oneDie.probability).toBeCloseTo(1 / 3, 12);

      // At least 1 seed on 5 dice = 1 - (2/3)^5
      const fiveDice = computeFoodConditionsProbability(baseGameDice, 5, [
        { comparator: 'at_least', count: 1, food: 'seed' },
      ]);
      expect(fiveDice.valid).toBe(true);
      expect(fiveDice.probability).toBeCloseTo(1 - Math.pow(2 / 3, 5), 12);
    });

    it('computes exactly single food condition', () => {
      // On Base dice, fish appears on 1 face => p = 1/6
      // Exactly 2 fish on 5 dice = C(5,2) * (1/6)^2 * (5/6)^3 = 10 * 125 / 7776
      const res = computeFoodConditionsProbability(baseGameDice, 5, [
        { comparator: 'exactly', count: 2, food: 'fish' },
      ]);
      expect(res.valid).toBe(true);
      expect(res.probability).toBeCloseTo((10 * 125) / 7776, 12);
    });

    it('handles dual-food matching without double counting on Oceania nectar + seed', () => {
      // On 1 Oceania die:
      // face 0 = nectar + seed, face 3 = nectar + cherry, face 5 = seed + slug
      // Condition: at least 1 nectar AND at least 1 seed => only face 0 satisfies both! (p = 1/6)
      const oneDie = computeFoodConditionsProbability(oceaniaExpansionDice, 1, [
        { comparator: 'at_least', count: 1, food: 'nectar' },
        { comparator: 'at_least', count: 1, food: 'seed' },
      ]);
      expect(oneDie.valid).toBe(true);
      expect(oneDie.probability).toBeCloseTo(1 / 6, 12);
    });

    it('computes multi-condition AND across distinct single-food faces', () => {
      // 2 Base dice: exactly 1 fish AND exactly 1 rodent => 2! * (1/6) * (1/6) = 2/36 = 1/18
      const res = computeFoodConditionsProbability(baseGameDice, 2, [
        { comparator: 'exactly', count: 1, food: 'fish' },
        { comparator: 'exactly', count: 1, food: 'rodent' },
      ]);
      expect(res.valid).toBe(true);
      expect(res.probability).toBeCloseTo(1 / 18, 12);
    });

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
});
