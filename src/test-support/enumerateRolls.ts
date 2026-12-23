import type { Dice, DiceFace } from '@/types';

/**
 * Lists every ordered outcome of rolling `diceCount` dice, each equally likely.
 * Deliberately naive: it is the independent oracle for the engine's closed forms.
 */
export function enumerateRolls(dice: Dice, diceCount: number): DiceFace[][] {
  let outcomes: DiceFace[][] = [[]];
  for (let i = 0; i < diceCount; i += 1) {
    outcomes = outcomes.flatMap((outcome) => dice.faces.map((face) => [...outcome, face]));
  }
  return outcomes;
}

/** Fraction of outcomes satisfying the predicate. */
export function fractionWhere<T>(outcomes: T[], predicate: (outcome: T) => boolean): number {
  return outcomes.filter(predicate).length / outcomes.length;
}
