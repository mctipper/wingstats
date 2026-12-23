import { describe, expect, it } from 'vitest';
import { changeComputeMode, normalizeState, type ByoState } from '@/render/renderByo';
import { getModifierLock, type ModifierKey } from '@/view/byoModifierRules';

const KEYS: ModifierKey[] = ['oppositeTarget', 'sumAcrossRolls', 'withholdSuccess', 'reroll'];
const fiveDice = { computeMode: 'roll-any-x-dice' as const, diceCount: 5, iterateDice: false };

/** A five-dice state with every modifier switched on. */
const makeState = (overrides: Partial<ByoState> = {}): ByoState => ({
  name: '',
  wingsearchId: 0,
  diceKey: 'base',
  computeMode: 'roll-any-x-dice',
  targets: ['seed'],
  mode: 'single',
  diceCount: 5,
  iterateDice: false,
  rolls: 2,
  iterateRolls: false,
  matchTarget: 1,
  oppositeTarget: true,
  sumAcrossRolls: true,
  withholdSuccess: true,
  reroll: true,
  ...overrides,
});

describe('getModifierLock', () => {
  it('leaves every modifier free for a five-dice standard power', () => {
    for (const key of KEYS) expect(getModifierLock(key, fiveDice)).toBeNull();
  });

  it.each(['unique-foods', 'unique-faces', 'push-your-luck'] as const)('locks every modifier off for %s', (computeMode) => {
    for (const key of KEYS) expect(getModifierLock(key, { ...fiveDice, computeMode })?.value).toBe(false);
  });

  it('locks match-x-within-y to withholding, leaving only the opposite target free', () => {
    const context = { ...fiveDice, computeMode: 'match-x-within-y' as const };
    expect(getModifierLock('withholdSuccess', context)?.value).toBe(true);
    expect(getModifierLock('sumAcrossRolls', context)?.value).toBe(false);
    expect(getModifierLock('reroll', context)?.value).toBe(false);
    expect(getModifierLock('oppositeTarget', context)).toBeNull();
  });

  it('allows reroll only for five dice that are not iterated', () => {
    expect(getModifierLock('reroll', { ...fiveDice, diceCount: 4 })?.reason).toContain('5 dice');
    expect(getModifierLock('reroll', { ...fiveDice, iterateDice: true })?.reason).toContain('iterating');
  });
});

describe('normalizeState modifier clean-up', () => {
  it('switches withholding on for match-x-within-y', () => {
    const state = makeState({ computeMode: 'match-x-within-y', withholdSuccess: false });
    normalizeState(state);
    expect(state.withholdSuccess).toBe(true);
  });
});

describe('changeComputeMode', () => {
  it('releases a locked-on modifier when leaving the mode that forced it', () => {
    const state = makeState({ withholdSuccess: false });
    changeComputeMode(state, 'match-x-within-y');
    expect(state.withholdSuccess).toBe(true);
    changeComputeMode(state, 'roll-any-x-dice');
    expect(state.withholdSuccess).toBe(false);
  });

  it('keeps a choice the user made between modes that leave it free', () => {
    const state = makeState();
    changeComputeMode(state, 'reset-the-birdfeeder');
    expect(state.withholdSuccess).toBe(true);
  });
});
