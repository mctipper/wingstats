import { describe, expect, it } from 'vitest';
import { buildQuerySummary } from '@/view/watoSummary';
import { baseGameDice } from '@/constants/dice';
import type { WatoState } from '@/view/watoState';

/** Builds a WATO form state, overriding only what a case cares about. */
function makeState(overrides: Partial<WatoState> = {}): WatoState {
  return {
    diceKey: 'base',
    diceCount: 2,
    queryMode: 'exact-faces',
    faceCounts: [1, 0, 0, 0, 0, 0],
    anythingCount: 1,
    conditions: [],
    ...overrides,
  };
}

describe('buildQuerySummary', () => {
  it('lists assigned faces and wildcard dice', () => {
    expect(buildQuerySummary(makeState(), baseGameDice)).toBe('Base dice • 2 dice • 1× seed, 1× anything');
  });

  it('says so when nothing is assigned', () => {
    const state = makeState({ diceCount: 1, faceCounts: [0, 0, 0, 0, 0, 0], anythingCount: 0 });
    expect(buildQuerySummary(state, baseGameDice)).toBe('Base dice • 1 die • No faces assigned');
  });

  it('joins food conditions with AND', () => {
    const state = makeState({
      queryMode: 'food-conditions',
      conditions: [
        { comparator: 'at_least', count: 1, food: 'seed' },
        { comparator: 'exactly', count: 0, food: 'fish' },
      ],
    });
    expect(buildQuerySummary(state, baseGameDice)).toBe('Base dice • 2 dice • at least 1 seed AND exactly 0 fish');
  });
});
