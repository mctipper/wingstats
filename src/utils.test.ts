import { describe, it, expect } from 'vitest';
import { camelCaseDisplay, formatPercent } from '@/utils';

describe('camelCaseDisplay', () => {
  it('capitalises a single lowercase word', () => {
    expect(camelCaseDisplay('seed')).toBe('Seed');
  });

  it('converts hyphen-separated compute modes to title case', () => {
    expect(camelCaseDisplay('push-your-luck')).toBe('Push Your Luck');
  });

  it('handles underscores', () => {
    expect(camelCaseDisplay('roll_any_x_dice')).toBe('Roll Any X Dice');
  });

  it('handles multiple consecutive separators as one boundary', () => {
    expect(camelCaseDisplay('roll--any__x  dice')).toBe('Roll Any X Dice');
  });

  it('leaves already-capitalised words as-is', () => {
    expect(camelCaseDisplay('Match X Within Y')).toBe('Match X Within Y');
  });
});

describe('formatPercent', () => {
  it('formats a mid-range probability to 2 decimals', () => {
    expect(formatPercent(0.5)).toBe('50.00%');
  });

  it('formats zero', () => {
    expect(formatPercent(0)).toBe('0.00%');
  });

  it('clamps values above 1 to 100%', () => {
    expect(formatPercent(1.5)).toBe('100.00%');
  });

  it('formats exactly 1 as 100%', () => {
    expect(formatPercent(1)).toBe('100.00%');
  });

  it('clamps negative values to 0%', () => {
    expect(formatPercent(-0.2)).toBe('0.00%');
  });

  it('adds extra precision for very small probabilities', () => {
    expect(formatPercent(0.00012345)).toBe('0.012%');
  });

  it('adds even more precision for tinier probabilities', () => {
    expect(formatPercent(0.0000012345)).toBe('0.00012%');
  });

  it('returns default for non-numeric input', () => {
    expect(formatPercent(undefined)).toBe('0.00%');
  });

  it('returns default for non-finite input', () => {
    expect(formatPercent(NaN)).toBe('0.00%');
    expect(formatPercent(Infinity)).toBe('0.00%');
  });
});
