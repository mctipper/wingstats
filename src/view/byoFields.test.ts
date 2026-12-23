import { describe, expect, it } from 'vitest';
import { showsMatchTarget } from '@/view/byoFields';

describe('showsMatchTarget', () => {
  it('shows the field for any roll-based power that is not summing', () => {
    expect(showsMatchTarget({ computeMode: 'roll-any-x-dice', sumAcrossRolls: false }, true)).toBe(true);
    expect(showsMatchTarget({ computeMode: 'match-x-within-y', sumAcrossRolls: true }, true)).toBe(true);
  });

  it('hides it where the engine ignores it', () => {
    expect(showsMatchTarget({ computeMode: 'roll-any-x-dice', sumAcrossRolls: true }, true)).toBe(false);
    expect(showsMatchTarget({ computeMode: 'push-your-luck', sumAcrossRolls: false }, false)).toBe(false);
    expect(showsMatchTarget({ computeMode: 'unique-faces', sumAcrossRolls: false }, false)).toBe(false);
  });
});
