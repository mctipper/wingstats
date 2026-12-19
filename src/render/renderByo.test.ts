import { describe, expect, it } from 'vitest';
import birdsData from '@/data/birds.json';
import type { BirdConfig } from '@/types';
import {
  buildByoBirdConfig,
  buildLoadEntries,
  filterLoadEntries,
  findNamedBirdIndex,
  getPowerCapabilities,
  groupLoadEntries,
  hasCatalogName,
  loadBirdIntoState,
  normalizeState,
  readSavedBirds,
  removeNamedBird,
  upsertNamedBird,
  writeSavedBirds,
  type ByoState,
} from '@/render/renderByo';

class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

function makeBird(name: string): BirdConfig {
  return {
    name,
    wingsearchId: 0,
    expansion: 'Base',
    computeMode: 'roll-any-x-dice',
    diceCount: 3,
    rolls: 1,
    target: 'seed',
    mode: 'single',
  };
}

function makeByoState(overrides: Partial<ByoState> = {}): ByoState {
  return {
    name: '',
    wingsearchId: 0,
    diceKey: 'base',
    computeMode: 'roll-any-x-dice',
    targets: ['seed'],
    mode: 'single',
    diceCount: 3,
    iterateDice: false,
    rolls: 1,
    iterateRolls: false,
    matchTarget: 2,
    oppositeTarget: false,
    sumAcrossRolls: false,
    withholdSuccess: false,
    consecutiveSuccess: false,
    reroll: false,
    ...overrides,
  };
}

describe('BYO saved bird storage', () => {
  it('returns an empty list when storage is missing or contains invalid data', () => {
    expect(readSavedBirds(null)).toEqual([]);

    const storage = new MemoryStorage();
    expect(readSavedBirds(storage)).toEqual([]);

    storage.setItem('wingstats.byo.customBirds', 'not json');
    expect(readSavedBirds(storage)).toEqual([]);

    storage.setItem('wingstats.byo.customBirds', JSON.stringify({ name: 'nope' }));
    expect(readSavedBirds(storage)).toEqual([]);

    storage.setItem(
      'wingstats.byo.customBirds',
      JSON.stringify([{ name: 'Incomplete' }, makeBird('Valid Bird')])
    );
    expect(readSavedBirds(storage)).toEqual([makeBird('Valid Bird')]);
  });

  it('round-trips saved birds through storage', () => {
    const storage = new MemoryStorage();
    const birds = [makeBird('My Custom Hawk'), makeBird('Second Bird')];

    expect(writeSavedBirds(birds, storage)).toBe(true);
    expect(readSavedBirds(storage)).toEqual(birds);
  });

  it('removes the storage key when the saved list becomes empty', () => {
    const storage = new MemoryStorage();
    storage.setItem('wingstats.byo.customBirds', JSON.stringify([makeBird('My Custom Hawk')]));

    expect(writeSavedBirds([], storage)).toBe(true);
    expect(storage.getItem('wingstats.byo.customBirds')).toBeNull();
  });

  it('returns false when storage is unavailable', () => {
    expect(writeSavedBirds([makeBird('My Custom Hawk')], null)).toBe(false);
  });
});

describe('BYO saved bird name handling', () => {
  it('finds names case-insensitively while ignoring surrounding whitespace', () => {
    const birds = [makeBird('My Custom Hawk'), makeBird('Other Bird')];

    expect(findNamedBirdIndex(birds, '  my custom hawk ')).toBe(0);
    expect(findNamedBirdIndex(birds, 'MISSING')).toBe(-1);
    expect(findNamedBirdIndex(birds, '   ')).toBe(-1);
  });

  it('detects collisions with the shipped bird catalog', () => {
    const catalog = [makeBird('Barn Owl'), makeBird('American Kestrel')];

    expect(hasCatalogName(catalog, ' barn owl ')).toBe(true);
    expect(hasCatalogName(catalog, 'Barn Owls')).toBe(false);
    expect(hasCatalogName(catalog, '')).toBe(false);
  });

  it('appends new saved birds and overwrites existing birds by name', () => {
    const original = [makeBird('My Custom Hawk')];
    const replacement = { ...makeBird('my custom hawk'), diceCount: 5 };

    const appended = upsertNamedBird(original, makeBird('Second Bird'));
    expect(appended).toHaveLength(2);
    expect(original).toHaveLength(1);

    const overwritten = upsertNamedBird(original, replacement);
    expect(overwritten).toHaveLength(1);
    expect(overwritten[0].diceCount).toBe(5);
    expect(original[0].diceCount).toBe(3);
  });

  it('removes saved birds by name without mutating the original list', () => {
    const original = [makeBird('My Custom Hawk'), makeBird('Second Bird')];

    const removed = removeNamedBird(original, ' my custom hawk ');
    expect(removed).toEqual([makeBird('Second Bird')]);
    expect(original).toHaveLength(2);

    const unchanged = removeNamedBird(original, 'Missing Bird');
    expect(unchanged).toEqual(original);
    expect(unchanged).not.toBe(original);
  });
});

describe('BYO power-type capabilities', () => {
  it('gates options by power type', () => {
    expect(getPowerCapabilities('unique-foods')).toEqual({
      target: false,
      successCounting: false,
      rolls: false,
      iterateDice: false,
      iterateRolls: false,
      matchTarget: false,
      oppositeTarget: false,
      sumAcrossRolls: false,
      withholdSuccess: false,
      withholdSuccessLocked: false,
      consecutiveSuccess: false,
      reroll: false,
    });

    const push = getPowerCapabilities('push-your-luck');
    expect(push.target).toBe(true);
    expect(push.rolls).toBe(true);
    expect(push.successCounting).toBe(false);
    expect(push.oppositeTarget).toBe(false);

    const match = getPowerCapabilities('match-x-within-y');
    expect(match.matchTarget).toBe(true);
    expect(match.withholdSuccess).toBe(true);
    expect(match.withholdSuccessLocked).toBe(true);
    expect(match.sumAcrossRolls).toBe(false);
    expect(match.reroll).toBe(false);

    const reset = getPowerCapabilities('reset-the-birdfeeder');
    expect(reset.iterateDice).toBe(false);
    expect(reset.iterateRolls).toBe(true);
    expect(reset.successCounting).toBe(true);
    expect(reset.reroll).toBe(true);
  });
});

describe('BYO state normalisation', () => {
  it('keeps advanced modifiers across power types while still gating other controls', () => {
    const matchState = makeByoState({
      computeMode: 'match-x-within-y',
      mode: 'multiple',
      diceCount: 5,
      rolls: 3,
      iterateDice: true,
      iterateRolls: true,
      matchTarget: 3,
      oppositeTarget: true,
      sumAcrossRolls: true,
      withholdSuccess: false,
      consecutiveSuccess: true,
      reroll: true,
    });

    normalizeState(matchState);

    expect(matchState.mode).toBe('single');
    expect(matchState.iterateDice).toBe(false);
    expect(matchState.iterateRolls).toBe(false);
    expect(matchState.oppositeTarget).toBe(true);
    expect(matchState.sumAcrossRolls).toBe(true);
    expect(matchState.withholdSuccess).toBe(false);
    expect(matchState.consecutiveSuccess).toBe(true);
    expect(matchState.reroll).toBe(true);

    const uniqueState = makeByoState({
      computeMode: 'unique-foods',
      diceCount: 5,
      rolls: 3,
      oppositeTarget: true,
      sumAcrossRolls: true,
      withholdSuccess: true,
      consecutiveSuccess: true,
      reroll: true,
    });
    normalizeState(uniqueState);
    expect(uniqueState.oppositeTarget).toBe(true);
    expect(uniqueState.sumAcrossRolls).toBe(true);
    expect(uniqueState.withholdSuccess).toBe(true);
    expect(uniqueState.consecutiveSuccess).toBe(true);
    expect(uniqueState.reroll).toBe(true);
  });

  it('keeps modifiers on a single roll and only clears reroll below five dice', () => {
    const state = makeByoState({
      computeMode: 'roll-any-x-dice',
      diceCount: 4,
      rolls: 1,
      mode: 'multiple',
      oppositeTarget: true,
      sumAcrossRolls: true,
      withholdSuccess: true,
      consecutiveSuccess: true,
      reroll: true,
    });

    normalizeState(state);

    expect(state.oppositeTarget).toBe(true);
    expect(state.sumAcrossRolls).toBe(true);
    expect(state.withholdSuccess).toBe(true);
    expect(state.consecutiveSuccess).toBe(true);
    expect(state.reroll).toBe(false);
    expect(state.mode).toBe('multiple');

    const fullPool = makeByoState({
      computeMode: 'roll-dice-not-in-the-birdfeeder',
      diceCount: 5,
      rolls: 1,
      iterateDice: true,
      reroll: true,
    });
    normalizeState(fullPool);
    expect(fullPool.reroll).toBe(true);
    expect(fullPool.iterateDice).toBe(true);
  });

  it('forces a single success when only one die is rolled once', () => {
    const state = makeByoState({ diceCount: 1, rolls: 1, mode: 'multiple' });
    normalizeState(state);
    expect(state.mode).toBe('single');
  });
});

describe('BYO loading existing bird powers', () => {
  it('restores every advanced modifier from a loaded configuration', () => {
    const state = makeByoState();
    loadBirdIntoState(state, {
      name: 'Loaded Bird',
      wingsearchId: 0,
      expansion: 'Base',
      computeMode: 'reset-the-birdfeeder',
      diceCount: 5,
      rolls: 3,
      target: 'seed, fish',
      matchTarget: 4,
      mode: 'multiple',
      iterateRolls: true,
      oppositeTarget: true,
      sumAcrossRolls: true,
      withholdSuccess: true,
      consecutiveSuccess: true,
      reroll: true,
    });

    expect(state.name).toBe('Loaded Bird');
    expect(state.diceKey).toBe('base');
    expect(state.targets).toEqual(['seed', 'fish']);
    expect(state.mode).toBe('multiple');
    expect(state.diceCount).toBe(5);
    expect(state.rolls).toBe(3);
    expect(state.matchTarget).toBe(4);
    expect(state.iterateRolls).toBe(true);
    expect(state.oppositeTarget).toBe(true);
    expect(state.sumAcrossRolls).toBe(true);
    expect(state.withholdSuccess).toBe(true);
    expect(state.consecutiveSuccess).toBe(true);
    expect(state.reroll).toBe(true);
  });

  it('loads a catalog bird with model-driven withhold success', () => {
    const bird = (birdsData as BirdConfig[]).find(
      (entry) => entry.name === 'Philippine Eagle'
    );
    expect(bird).toBeDefined();

    const state = makeByoState();
    loadBirdIntoState(state, bird as BirdConfig);

    expect(state.computeMode).toBe('match-x-within-y');
    expect(state.matchTarget).toBe(3);
    expect(state.rolls).toBe(3);
    expect(state.withholdSuccess).toBe(true);
    expect(state.oppositeTarget).toBe(false);
    expect(state.reroll).toBe(false);
    expect(state.wingsearchId).toBe(413);
  });
});

describe('BYO load dropdown grouping', () => {
  const entries = buildLoadEntries(
    [{ ...makeBird('Zeta Custom'), computeMode: 'push-your-luck' }],
    [
      { ...makeBird('Barn Owl'), computeMode: 'roll-dice-not-in-the-birdfeeder' },
      { ...makeBird('Anhinga'), computeMode: 'roll-dice-not-in-the-birdfeeder' },
      { ...makeBird('Eurasian Kestrel'), computeMode: 'roll-any-x-dice' },
      { ...makeBird('Brahminy Kite'), computeMode: 'push-your-luck' },
    ]
  );

  it('groups by power type in dropdown order and alphabetises within groups', () => {
    const groups = groupLoadEntries(entries);

    expect(groups.map((group) => group.mode)).toEqual([
      'roll-dice-not-in-the-birdfeeder',
      'roll-any-x-dice',
      'push-your-luck',
    ]);
    expect(groups[0].label).toBe('Roll dice not in the birdfeeder');
    expect(groups[0].entries.map((entry) => entry.label)).toEqual(['Anhinga', 'Barn Owl']);
    expect(groups[1].entries.map((entry) => entry.label)).toEqual(['Eurasian Kestrel']);
    expect(groups[2].entries.map((entry) => entry.label)).toEqual([
      'Brahminy Kite',
      '+ Zeta Custom',
    ]);
  });

  it('searches bird names only, not power-type labels', () => {
    expect(filterLoadEntries(entries, 'owl').map((entry) => entry.label)).toEqual(['Barn Owl']);
    expect(filterLoadEntries(entries, 'push your luck')).toEqual([]);
    expect(filterLoadEntries(entries, 'roll-any-x-dice')).toEqual([]);
    expect(filterLoadEntries(entries, '  ')).toHaveLength(entries.length);
  });
});

describe('BYO BirdConfig defaults', () => {
  it('uses the display fallback name when the custom name is blank', () => {
    const config = buildByoBirdConfig(makeByoState({ name: '   ' }));
    expect(config.name).toBe('Custom Bird Power');
    expect(config.wingsearchId).toBe(0);
  });

  it('keeps the trimmed custom name when one is supplied', () => {
    const config = buildByoBirdConfig(makeByoState({ name: '  My Custom Hawk  ' }));
    expect(config.name).toBe('My Custom Hawk');
  });

  it('preserves the wingsearch link while a catalog bird is loaded', () => {
    const config = buildByoBirdConfig(makeByoState({ wingsearchId: 413 }));
    expect(config.wingsearchId).toBe(413);
  });
});
