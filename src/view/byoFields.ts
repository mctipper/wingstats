import type { ComputeMode } from '@/types';

/**
 * Whether the match target field is shown. It must be visible whenever the
 * engine would apply it as a threshold, on a single roll as much as on several.
 */
export function showsMatchTarget(
  state: { computeMode: ComputeMode; sumAcrossRolls: boolean },
  supportsMatchTarget: boolean
): boolean {
  return supportsMatchTarget && (state.computeMode === 'match-x-within-y' || !state.sumAcrossRolls);
}
