import type { WatoState } from '@/view/watoState';

/**
 * Fits the current selections into a new dice count so they never exceed the
 * pool. Wildcard dice are trimmed before named faces, because named faces are
 * the more deliberate choice. Does not mutate the given state.
 */
export function resizeWatoSelection(state: WatoState, diceCount: number): WatoState {
  const faceCounts = state.faceCounts.map((c) => Math.min(c, diceCount));
  let anythingCount = Math.min(state.anythingCount, diceCount);

  let overflow = faceCounts.reduce((sum, c) => sum + c, 0) + anythingCount - diceCount;
  if (overflow > 0) {
    const fromAnything = Math.min(anythingCount, overflow);
    anythingCount -= fromAnything;
    overflow -= fromAnything;

    for (let i = faceCounts.length - 1; i >= 0 && overflow > 0; i -= 1) {
      const take = Math.min(faceCounts[i], overflow);
      faceCounts[i] -= take;
      overflow -= take;
    }
  }

  const conditions = state.conditions.map((c) => ({ ...c, count: Math.min(c.count, diceCount) }));
  return { ...state, diceCount, faceCounts, anythingCount, conditions };
}
