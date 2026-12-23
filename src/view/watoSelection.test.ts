import { describe, expect, it } from 'vitest';
import { resizeWatoSelection } from '@/view/watoSelection';
import type { WatoState } from '@/view/watoState';

const state: WatoState = {
  diceKey: 'base',
  diceCount: 5,
  queryMode: 'exact-faces',
  faceCounts: [2, 0, 2, 0, 0, 0],
  anythingCount: 1,
  conditions: [{ comparator: 'at_least', count: 4, food: 'seed' }],
};

describe('resizeWatoSelection', () => {
  it('trims wildcards first, then faces from the end', () => {
    expect(resizeWatoSelection(state, 4)).toMatchObject({ faceCounts: [2, 0, 2, 0, 0, 0], anythingCount: 0 });
    expect(resizeWatoSelection(state, 3)).toMatchObject({ faceCounts: [2, 0, 1, 0, 0, 0], anythingCount: 0 });
    expect(resizeWatoSelection(state, 1)).toMatchObject({ faceCounts: [1, 0, 0, 0, 0, 0], anythingCount: 0 });
  });

  it('caps condition counts at the new dice count', () => {
    expect(resizeWatoSelection(state, 2).conditions[0].count).toBe(2);
  });

  it('keeps selections when the pool grows, without mutating the input', () => {
    const before = structuredClone(state);
    expect(resizeWatoSelection(state, 1)).not.toBe(state);
    expect(state).toEqual(before);
    expect(resizeWatoSelection({ ...state, diceCount: 3 }, 5).faceCounts).toEqual(state.faceCounts);
  });
});
