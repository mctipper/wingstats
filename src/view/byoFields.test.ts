import { describe, expect, it } from 'vitest';
import { resolveMatchTarget, type MatchTargetContext } from '@/view/byoFields';

/** A reset power needing all five dice, as Blue Duck does. */
const context: MatchTargetContext = {
  computeMode: 'reset-the-birdfeeder',
  sumAcrossRolls: false,
  diceCount: 5,
  rolls: 1,
  matchTarget: 5,
};

describe('resolveMatchTarget', () => {
  it('leaves the editable value alone, even when it cannot be reached', () => {
    expect(resolveMatchTarget({ ...context, computeMode: 'match-x-within-y', matchTarget: 25 })).toBe(25);
  });

  it('keeps a reachable threshold on other powers', () => {
    expect(resolveMatchTarget(context)).toBe(5);
    expect(resolveMatchTarget({ ...context, diceCount: 3, rolls: 2 })).toBe(5);
  });

  it('caps a locked threshold at the most dice that can match', () => {
    expect(resolveMatchTarget({ ...context, diceCount: 4 })).toBe(4);
  });

  it('falls back to 1 where the engine ignores it', () => {
    expect(resolveMatchTarget({ ...context, sumAcrossRolls: true })).toBe(1);
    expect(resolveMatchTarget({ ...context, computeMode: 'push-your-luck' })).toBe(1);
  });
});
