import type { ComputeMode } from '@/types';

/** The parts of the BYO form that decide which match target is in effect. */
export interface MatchTargetContext {
  computeMode: ComputeMode;
  sumAcrossRolls: boolean;
  diceCount: number;
  rolls: number;
  matchTarget: number;
}

/**
 * Resolves the match target for the form. Only match X within Y lets the user
 * edit it, so elsewhere the value must stay meaningful without their help: the
 * engine still applies a loaded bird's threshold (e.g. Blue Duck), which is
 * kept but capped at what the dice can reach. Where the engine ignores it, it
 * falls back to 1 so it cannot resurface later as a hidden threshold.
 */
export function resolveMatchTarget(context: MatchTargetContext): number {
  const { computeMode, sumAcrossRolls, diceCount, rolls, matchTarget } = context;
  if (computeMode === 'match-x-within-y') return matchTarget;
  if (computeMode === 'push-your-luck' || sumAcrossRolls) return 1;
  return Math.min(matchTarget, diceCount * rolls);
}
