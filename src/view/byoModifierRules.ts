import type { ComputeMode } from '@/types';

export type ModifierKey = 'oppositeTarget' | 'sumAcrossRolls' | 'withholdSuccess' | 'reroll';

/** The parts of the BYO form that decide whether a modifier is usable. */
export interface ModifierContext {
  computeMode: ComputeMode;
  diceCount: number;
  iterateDice: boolean;
}

/** A modifier the user cannot change, and the value it is held at. */
export interface ModifierLock {
  value: boolean;
  reason: string;
}

/**
 * Explains whether a modifier is fixed for this form, or returns null when the
 * user is free to toggle it. The one source of truth for both the checkbox and
 * state normalisation: anything the engine would ignore is locked here.
 */
export function getModifierLock(key: ModifierKey, context: ModifierContext): ModifierLock | null {
  const off = (reason: string): ModifierLock => ({ value: false, reason });
  const { computeMode } = context;

  if (computeMode === 'unique-foods' || computeMode === 'unique-faces') {
    return off('Modifiers do not apply to unique-count powers.');
  }

  if (computeMode === 'match-x-within-y') {
    if (key === 'withholdSuccess') return { value: true, reason: 'Match X within Y always withholds success dice.' };
    if (key === 'sumAcrossRolls') return off('Match X within Y already counts across rolls.');
    if (key === 'reroll') return off('Reroll does not apply to match X within Y.');
  }

  if (computeMode === 'push-your-luck' && key !== 'withholdSuccess') {
    if (key === 'oppositeTarget') return off('Targeting opposite does not apply to push your luck.');
    if (key === 'sumAcrossRolls') return off('Sum across rolls does not apply to push your luck.');
    return off('Reroll does not apply to push your luck.');
  }
  if (computeMode === 'push-your-luck') return off('Withholding does not apply to push your luck.');

  if (key === 'reroll') {
    if (context.diceCount !== 5) return off('Reroll can only be enabled with 5 dice.');
    if (context.iterateDice) return off('Reroll cannot be used while iterating dice.');
  }
  return null;
}
