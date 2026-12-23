import { describe, expect, it } from 'vitest';
import { buildKeyDetails, buildTargetDetails } from '@/view/birdDetails';
import type { BirdConfig } from '@/types';

/** Builds a minimal bird, overriding only what a case cares about. */
function makeBird(overrides: Partial<BirdConfig> = {}): BirdConfig {
  return {
    name: 'Test Bird',
    wingsearchId: 1,
    expansion: 'Base',
    computeMode: 'roll-any-x-dice',
    diceCount: 3,
    rolls: 1,
    target: 'seed',
    mode: 'single',
    ...overrides,
  };
}

describe('buildTargetDetails', () => {
  it('pluralises for several targets', () => {
    expect(buildTargetDetails(makeBird())).toBe('Target: SEED');
    expect(buildTargetDetails(makeBird({ target: 'seed,fish' }))).toBe('Targets: SEED, FISH');
  });

  it.each(['unique-foods', 'unique-faces'] as const)('is empty for %s', (computeMode) => {
    expect(buildTargetDetails(makeBird({ computeMode }))).toBe('');
  });
});

describe('buildKeyDetails', () => {
  it('shows the dice count only when it is not iterated', () => {
    expect(buildKeyDetails(makeBird())).toBe('Dice: 3');
    expect(buildKeyDetails(makeBird({ iterateDice: true }))).toBe('');
  });

  it('lists match, rolls and modifiers in order', () => {
    const bird = makeBird({
      computeMode: 'match-x-within-y',
      matchTarget: 2,
      rolls: 3,
      sumAcrossRolls: true,
      oppositeTarget: true,
    });
    expect(buildKeyDetails(bird)).toBe('Match: 2 • Rolls: 3 • Sum Across Rolls • Targeting Opposite');
  });
});
