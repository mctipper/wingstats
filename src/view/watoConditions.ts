import type { Food } from '@/types';
import type { FoodComparator, FoodCondition } from '@/compute/watoHelper';

/*
Invariant: each food appears in at most one condition. Two conditions on the
same food always collapse into one or contradict each other, so the limit loses
no expressible query and caps the list at one row per food on the dice.
*/

/** Lists the foods no condition uses yet, in display order. */
export function getUnusedFoods(conditions: FoodCondition[], availableFoods: Food[]): Food[] {
  const used = new Set<Food>(conditions.map((c) => c.food));
  return availableFoods.filter((food) => !used.has(food));
}

/** Smallest meaningful count: "at least 0" is always true, "exactly 0" is not. */
export function getMinConditionCount(comparator: FoodComparator): number {
  return comparator === 'at_least' ? 1 : 0;
}

/** Switches comparator, raising the count when it would become meaningless. */
export function changeComparator(
  condition: FoodCondition,
  comparator: FoodComparator
): FoodCondition {
  return {
    ...condition,
    comparator,
    count: Math.max(condition.count, getMinConditionCount(comparator)),
  };
}

/**
 * Appends a default condition for the first unused food. Returns the list
 * unchanged once every food has a condition.
 */
export function addCondition(conditions: FoodCondition[], availableFoods: Food[]): FoodCondition[] {
  const [food] = getUnusedFoods(conditions, availableFoods);
  if (!food) return conditions;
  return [...conditions, { comparator: 'at_least', count: 1, food }];
}
