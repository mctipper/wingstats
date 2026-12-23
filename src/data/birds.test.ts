import { describe, expect, it } from 'vitest';
import birdsData from '@/data/birds.json';
import { computeBird } from '@/compute/computeHelper';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import { buildByoBirdConfig, loadBirdIntoState, type ByoState } from '@/render/renderByo';
import type { BirdConfig, ComputeResult } from '@/types';
import { getModifierLock } from '@/view/byoModifierRules';

const birds = birdsData as BirdConfig[];
const FOODS = ['seed', 'slug', 'fish', 'cherry', 'rodent', 'nectar'];
const MODES = [
  'reset-the-birdfeeder',
  'roll-dice-not-in-the-birdfeeder',
  'roll-any-x-dice',
  'push-your-luck',
  'match-x-within-y',
  'unique-foods',
  'unique-faces',
];

/** Reduces results to the figures a user sees, ignoring which dice set object produced them. */
function figures(results: ComputeResult[]): string[] {
  return results.map((r) => `${r.successProb.toFixed(10)}/${r.expectedValue.toFixed(10)}`);
}

/** Loads a catalogue bird through the BYO form and computes what BYO would show. */
function computeViaByo(bird: BirdConfig): ComputeResult[] {
  const state = {} as ByoState;
  loadBirdIntoState(state, bird);
  const dice = state.diceKey === 'oceania' ? oceaniaExpansionDice : baseGameDice;
  return computeBird(buildByoBirdConfig(state), dice);
}

describe('bird catalogue', () => {
  it('is populated with uniquely named birds and unique wingsearch ids', () => {
    expect(birds.length).toBeGreaterThan(0);
    expect(new Set(birds.map((b) => b.name.trim().toLowerCase())).size).toBe(birds.length);
    expect(new Set(birds.map((b) => b.wingsearchId)).size).toBe(birds.length);
  });

  it.each(birds)('$name has a well-formed configuration', (bird) => {
    expect(bird.name.trim()).not.toBe('');
    expect(Number.isInteger(bird.wingsearchId) && bird.wingsearchId > 0).toBe(true);
    expect(MODES).toContain(bird.computeMode);
    expect(['single', 'multiple']).toContain(bird.mode);
    expect([1, 2, 3, 4, 5]).toContain(bird.diceCount);
    expect([1, 2, 3, 4, 5]).toContain(bird.rolls);
    for (const food of bird.target.split(',')) expect(FOODS).toContain(food.trim());
  });

  it.each(birds)('$name only combines settings that are permitted together', (bird) => {
    if (bird.reroll) {
      expect(bird.diceCount).toBe(5);
      expect(bird.iterateDice).toBeFalsy();
      expect(['push-your-luck', 'match-x-within-y']).not.toContain(bird.computeMode);
    }
    if (bird.computeMode === 'match-x-within-y') expect(bird.matchTarget).toBeGreaterThan(0);
    if (bird.crossSection) expect(bird.target.split(',')).toHaveLength(2);
  });

  it.each(birds)('$name sets no modifier its power type would ignore', (bird) => {
    for (const key of ['oppositeTarget', 'sumAcrossRolls', 'withholdSuccess', 'reroll'] as const) {
      const lock = getModifierLock(key, { ...bird, iterateDice: !!bird.iterateDice });
      if (bird[key]) expect(lock?.value ?? true).toBe(true);
    }
  });

  it.each(birds)('$name shows the same figures when loaded into BYO', (bird) => {
    expect(figures(computeViaByo(bird))).toEqual(figures(computeBird(bird, baseGameDice)));
  });
});
