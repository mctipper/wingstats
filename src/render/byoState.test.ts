import { afterEach, describe, expect, it, vi } from 'vitest';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import { computeBird } from '@/compute/computeHelper';
import birdsData from '@/data/birds.json';
import {
  buildByoBirdConfig,
  changeComputeMode,
  loadBirdIntoState,
  normalizeState,
  readSavedBirds,
  writeSavedBirds,
  type ByoState,
} from '@/render/renderByo';
import type { BirdConfig } from '@/types';

/** A valid default-like form state. */
const makeState = (overrides: Partial<ByoState> = {}): ByoState => ({
  name: '',
  wingsearchId: 0,
  diceKey: 'base',
  computeMode: 'roll-any-x-dice',
  targets: ['seed'],
  mode: 'single',
  diceCount: 3,
  iterateDice: false,
  rolls: 2,
  iterateRolls: false,
  matchTarget: 1,
  oppositeTarget: false,
  sumAcrossRolls: false,
  withholdSuccess: false,
  reroll: false,
  ...overrides,
});

const bird: BirdConfig = {
  name: 'Saved Bird',
  wingsearchId: 0,
  expansion: 'Base',
  computeMode: 'roll-any-x-dice',
  diceCount: 3,
  rolls: 1,
  target: 'seed',
  mode: 'single',
};

/** Storage whose every access fails, as with a blocked or full browser store. */
const brokenStorage = (): Storage => {
  const fail = () => {
    throw new Error('storage unavailable');
  };
  return { getItem: fail, setItem: fail, removeItem: fail, clear: fail, key: fail, length: 0 };
};

afterEach(() => vi.unstubAllGlobals());

describe('saved bird storage failures', () => {
  it('reads nothing and reports failed writes when storage throws', () => {
    expect(readSavedBirds(brokenStorage())).toEqual([]);
    expect(writeSavedBirds([bird], brokenStorage())).toBe(false);
    expect(writeSavedBirds([], brokenStorage())).toBe(false);
  });

  it('copes with a browser that blocks access to localStorage itself', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('blocked');
      },
    });
    expect(readSavedBirds()).toEqual([]);
    expect(writeSavedBirds([bird])).toBe(false);
  });

  it.each([
    { field: 'name', value: 1 },
    { field: 'computeMode', value: 'bogus' },
    { field: 'diceCount', value: '3' },
    { field: 'rolls', value: null },
    { field: 'target', value: undefined },
    { field: 'mode', value: 'both' },
  ])('discards a saved record with an invalid $field', ({ field, value }) => {
    const stored = JSON.stringify([{ ...bird, [field]: value }, null]);
    expect(readSavedBirds({ ...brokenStorage(), getItem: () => stored })).toEqual([]);
  });
});

describe('normalizeState limits', () => {
  it.each([
    { input: { computeMode: 'match-x-within-y' as const, diceCount: 9, rolls: 0, matchTarget: 99 }, expected: { diceCount: 5, rolls: 1, matchTarget: 25 } },
    { input: { diceCount: NaN, rolls: 2.6, matchTarget: -1 }, expected: { diceCount: 1, rolls: 3, matchTarget: 1 } },
  ])('clamps $input', ({ input, expected }) => {
    const state = makeState(input);
    normalizeState(state);
    expect(state).toMatchObject(expected);
  });

  it('drops nectar on base dice only, never leaving a targeted power without a target', () => {
    const base = makeState({ targets: ['nectar'] });
    const oceania = makeState({ targets: ['nectar'], diceKey: 'oceania' });
    normalizeState(base);
    normalizeState(oceania);
    expect(base.targets).toEqual(['seed']);
    expect(oceania.targets).toEqual(['nectar']);
  });

  it('switches iteration off when there is only one step', () => {
    const state = makeState({ diceCount: 1, rolls: 1, iterateDice: true, iterateRolls: true });
    normalizeState(state);
    expect(state).toMatchObject({ iterateDice: false, iterateRolls: false });
  });

  it('prefers iterating dice when both iterations are requested', () => {
    const state = makeState({ iterateDice: true, iterateRolls: true });
    normalizeState(state);
    expect(state).toMatchObject({ iterateDice: true, iterateRolls: false });
  });
});

describe('form and BirdConfig mapping', () => {
  it('omits the target for unique-count powers and records the dice set', () => {
    const config = buildByoBirdConfig(makeState({ computeMode: 'unique-foods', diceKey: 'oceania' }));
    expect(config).toMatchObject({ target: '', expansion: 'Oceania' });
  });

  it('joins several targets', () => {
    expect(buildByoBirdConfig(makeState({ targets: ['seed', 'fish'] })).target).toBe('seed,fish');
  });

  it('ignores unknown foods and reads the expansion loosely when loading', () => {
    const state = makeState();
    loadBirdIntoState(state, { ...bird, expansion: ' OCEANIA ', target: 'fish, worm' });
    expect(state).toMatchObject({ targets: ['fish'], diceKey: 'oceania', matchTarget: 1 });
  });
});

describe('locked match target', () => {
  it('does not carry an edited value over to a power that cannot edit it', () => {
    const state = makeState({ computeMode: 'match-x-within-y', matchTarget: 3 });
    changeComputeMode(state, 'roll-any-x-dice');
    expect(state.matchTarget).toBe(1);
  });

  it.each(birdsData as BirdConfig[])('keeps the odds of $name when loaded', (catalogBird) => {
    const dice = catalogBird.expansion === 'Oceania' ? oceaniaExpansionDice : baseGameDice;
    const state = makeState();
    loadBirdIntoState(state, catalogBird);
    const odds = (config: BirdConfig): number[] => computeBird(config, dice).map((r) => r.successProb);
    expect(odds(buildByoBirdConfig(state))).toEqual(odds(catalogBird));
  });
});
