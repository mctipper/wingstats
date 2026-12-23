import { describe, expect, it } from 'vitest';
import { getAvailableFoods, type FoodCondition } from '@/compute/watoHelper';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import type { Dice } from '@/types';
import {
  addCondition,
  changeComparator,
  getMinConditionCount,
  getUnusedFoods,
} from '@/view/watoConditions';

const seed: FoodCondition = { comparator: 'at_least', count: 1, food: 'seed' };
const fish: FoodCondition = { comparator: 'exactly', count: 0, food: 'fish' };

/** Adds conditions well past the limit, as repeated button clicks would. */
function addUntilFull(dice: Dice): FoodCondition[] {
  const foods = getAvailableFoods(dice);
  let conditions: FoodCondition[] = [seed];
  for (let i = 0; i < 10; i += 1) {
    conditions = addCondition(conditions, foods);
  }
  return conditions;
}

describe('getUnusedFoods', () => {
  const foods = getAvailableFoods(baseGameDice);

  it('excludes used foods whatever their comparator, keeping display order', () => {
    expect(getUnusedFoods([fish, seed], foods)).toEqual(['slug', 'cherry', 'rodent']);
  });

  it('returns every food when there are no conditions', () => {
    expect(getUnusedFoods([], foods)).toEqual(foods);
  });

  it('never offers nectar on Base dice', () => {
    expect(getUnusedFoods([seed], foods)).not.toContain('nectar');
  });
});

describe('addCondition', () => {
  it('adds "at least 1" of the first unused food, filling gaps', () => {
    const slug: FoodCondition = { comparator: 'at_least', count: 2, food: 'slug' };
    expect(addCondition([slug, fish], getAvailableFoods(baseGameDice))).toEqual([slug, fish, seed]);
  });

  it.each([
    { dice: baseGameDice, max: 5 },
    { dice: oceaniaExpansionDice, max: 6 },
  ])('stops at $max conditions on $dice.name dice, one per food', ({ dice, max }) => {
    const conditions = addUntilFull(dice);
    expect(conditions).toHaveLength(max);
    expect(new Set(conditions.map((c) => c.food)).size).toBe(max);
  });

  it('does not mutate the given list', () => {
    const conditions = [seed];
    addCondition(conditions, getAvailableFoods(baseGameDice));
    expect(conditions).toEqual([seed]);
  });
});

describe('getMinConditionCount', () => {
  it('rules out "at least 0" but allows "exactly 0"', () => {
    expect(getMinConditionCount('at_least')).toBe(1);
    expect(getMinConditionCount('exactly')).toBe(0);
  });
});

describe('changeComparator', () => {
  it('raises "exactly 0" to "at least 1" without mutating the input', () => {
    const before = structuredClone(fish);
    expect(changeComparator(fish, 'at_least')).toEqual({ comparator: 'at_least', count: 1, food: 'fish' });
    expect(fish).toEqual(before);
  });

  it('keeps counts that are valid under the new comparator', () => {
    expect(changeComparator({ ...fish, count: 3 }, 'at_least').count).toBe(3);
    expect(changeComparator(seed, 'exactly')).toEqual({ ...seed, comparator: 'exactly' });
  });
});
