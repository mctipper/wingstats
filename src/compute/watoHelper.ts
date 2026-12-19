import type { Dice, DiceFace, Food } from '@/types';

export type FoodComparator = 'at_least' | 'exactly';

export interface FoodCondition {
  comparator: FoodComparator;
  count: number;
  food: Food;
}

export interface WatoResult {
  valid: boolean;
  error?: string;
  probability: number;
  oneIn: number | null;
}

const BASE_FOODS: Food[] = ['seed', 'slug', 'fish', 'cherry', 'rodent'];

export function getAvailableFoods(dice: Dice): Food[] {
  const hasNectar = dice.faces.some((f) => f.foods.includes('nectar'));
  return hasNectar ? [...BASE_FOODS, 'nectar'] : [...BASE_FOODS];
}

export function formatFaceLabel(face: DiceFace): string {
  return face.foods.join(' + ');
}

function factorial(n: number): number {
  let result = 1;
  for (let i = 2; i <= n; i += 1) {
    result *= i;
  }
  return result;
}

export function multinomialProbability(diceCount: number, faceCounts: number[], numFaces: number): number {
  let denom = 1;
  for (const count of faceCounts) {
    denom *= factorial(count);
  }
  const ways = factorial(diceCount) / denom;
  return ways * Math.pow(1 / numFaces, diceCount);
}

/**
 * Computes the probability of a face composition.
 *
 * `anythingCount` represents wildcard dice whose face is irrelevant. Those dice
 * are summed over every possible face, so the result is the probability that
 * each specified face appears at least its requested number of times.
 */
export function computeExactFacesProbability(
  dice: Dice,
  diceCount: number,
  faceCounts: number[],
  anythingCount = 0
): WatoResult {
  if (!Number.isInteger(diceCount) || diceCount < 1 || diceCount > 5) {
    return {
      valid: false,
      error: 'Dice count must be an integer between 1 and 5.',
      probability: 0,
      oneIn: null,
    };
  }

  if (faceCounts.length !== dice.faces.length) {
    return {
      valid: false,
      error: `Expected ${dice.faces.length} face counts.`,
      probability: 0,
      oneIn: null,
    };
  }

  if (faceCounts.some((c) => !Number.isInteger(c) || c < 0)) {
    return {
      valid: false,
      error: 'Face counts must be non-negative integers.',
      probability: 0,
      oneIn: null,
    };
  }

  if (!Number.isInteger(anythingCount) || anythingCount < 0) {
    return {
      valid: false,
      error: 'Anything count must be a non-negative integer.',
      probability: 0,
      oneIn: null,
    };
  }

  const totalSelected = faceCounts.reduce((sum, c) => sum + c, 0) + anythingCount;
  if (totalSelected !== diceCount) {
    const diff = diceCount - totalSelected;
    const msg =
      diff > 0
        ? `Select ${diff} more di${diff === 1 ? 'e' : 'ce'} (${totalSelected}/${diceCount} assigned).`
        : `Remove ${Math.abs(diff)} di${Math.abs(diff) === 1 ? 'e' : 'ce'} (${totalSelected}/${diceCount} assigned).`;
    return {
      valid: false,
      error: msg,
      probability: 0,
      oneIn: null,
    };
  }

  const numFaces = dice.faces.length;
  let probability: number;

  if (anythingCount === 0) {
    probability = multinomialProbability(diceCount, faceCounts, numFaces);
  } else {
    // Sum every completion of the wildcard dice across all faces. Each full
    // composition is reached exactly once, so this counts outcomes in which
    // the specified faces appear at least their requested number of times.
    const counts = faceCounts.slice();
    let total = 0;

    const enumerate = (faceIdx: number, remaining: number): void => {
      if (faceIdx === numFaces - 1) {
        counts[faceIdx] = faceCounts[faceIdx] + remaining;
        total += multinomialProbability(diceCount, counts, numFaces);
        return;
      }

      for (let c = 0; c <= remaining; c += 1) {
        counts[faceIdx] = faceCounts[faceIdx] + c;
        enumerate(faceIdx + 1, remaining - c);
      }
    };

    enumerate(0, anythingCount);
    probability = total;
  }

  const clamped = Math.min(1, Math.max(0, probability));
  return {
    valid: true,
    probability: clamped,
    oneIn: clamped > 0 ? 1 / clamped : null,
  };
}

export function computeFoodConditionsProbability(
  dice: Dice,
  diceCount: number,
  conditions: FoodCondition[]
): WatoResult {
  if (!Number.isInteger(diceCount) || diceCount < 1 || diceCount > 5) {
    return {
      valid: false,
      error: 'Dice count must be an integer between 1 and 5.',
      probability: 0,
      oneIn: null,
    };
  }

  if (conditions.length === 0) {
    return {
      valid: false,
      error: 'At least one food condition is required.',
      probability: 0,
      oneIn: null,
    };
  }

  for (const cond of conditions) {
    if (!Number.isInteger(cond.count) || cond.count < 0) {
      return {
        valid: false,
        error: 'Condition counts must be non-negative integers.',
        probability: 0,
        oneIn: null,
      };
    }
  }

  const numFaces = dice.faces.length;
  const counts = new Array<number>(numFaces).fill(0);
  let totalProb = 0;

  const matchesAll = (): boolean => {
    for (const cond of conditions) {
      let foodCount = 0;
      for (let i = 0; i < numFaces; i += 1) {
        if (dice.faces[i].foods.includes(cond.food)) {
          foodCount += counts[i];
        }
      }
      if (cond.comparator === 'at_least') {
        if (foodCount < cond.count) return false;
      } else if (foodCount !== cond.count) {
        return false;
      }
    }
    return true;
  };

  const enumerate = (faceIdx: number, remaining: number): void => {
    if (faceIdx === numFaces - 1) {
      counts[faceIdx] = remaining;
      if (matchesAll()) {
        totalProb += multinomialProbability(diceCount, counts, numFaces);
      }
      return;
    }

    for (let c = 0; c <= remaining; c += 1) {
      counts[faceIdx] = c;
      enumerate(faceIdx + 1, remaining - c);
    }
  };

  enumerate(0, diceCount);

  const probability = Math.min(1, Math.max(0, totalProb));
  return {
    valid: true,
    probability,
    oneIn: probability > 0 ? 1 / probability : null,
  };
}
