import { describe, it, expect } from 'vitest';
import { computeBird } from '@/compute/computeHelper';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import type { BirdConfig, Dice } from '@/types';

function makeBird(overrides: Partial<BirdConfig> = {}): BirdConfig {
  return {
    name: 'Test Bird',
    wingsearchId: 1,
    expansion: 'Base',
    computeMode: 'roll-any-x-dice',
    diceCount: 2,
    rolls: 1,
    target: 'seed',
    mode: 'multiple',
    ...overrides,
  };
}

function sumProbs(result: { failureProb: number; successProb: number }) {
  return result.failureProb + result.successProb;
}

describe('computeBird - standard single roll ("roll-any-x-dice")', () => {
  it('computes the multiple-hits case for 2 dice targeting seed', () => {
    const bird = makeBird({ diceCount: 2, target: 'seed', mode: 'multiple' });
    const [result] = computeBird(bird, baseGameDice);

    expect(sumProbs(result)).toBeCloseTo(1);
    expect(result.successProb).toBeCloseTo(5 / 9);
    expect(result.failureProb).toBeCloseTo(4 / 9);
    expect(result.expectedValue).toBeCloseTo(2 / 3);
    expect(result.distribution[0]).toBeCloseTo(4 / 9);
    expect(result.distribution[1]).toBeCloseTo(4 / 9);
    expect(result.distribution[2]).toBeCloseTo(1 / 9);
    expect(result.rerollApplied).toBe(false);
  });

  it('computes the single-mode case (expectedValue mirrors successProb)', () => {
    const bird = makeBird({ diceCount: 2, target: 'seed', mode: 'single' });
    const [result] = computeBird(bird, baseGameDice);

    expect(result.successProb).toBeCloseTo(5 / 9);
    expect(result.expectedValue).toBe(result.successProb);
  });

  it('flips success/failure under oppositeTarget for single mode', () => {
    const bird = makeBird({ diceCount: 2, target: 'seed', mode: 'single', oppositeTarget: true });
    const [result] = computeBird(bird, baseGameDice);

    // opposite success == probability of rolling zero targets
    expect(result.successProb).toBeCloseTo(4 / 9);
    expect(result.expectedValue).toBe(result.successProb);
  });

  it('uses the complement distribution under oppositeTarget for multiple mode', () => {
    const bird = makeBird({ diceCount: 2, target: 'seed', mode: 'multiple', oppositeTarget: true });
    const [result] = computeBird(bird, baseGameDice);

    expect(result.successProb).toBeCloseTo(8 / 9);
    expect(result.expectedValue).toBeCloseTo(4 / 3);
    expect(result.distribution[0]).toBeCloseTo(1 / 9);
    expect(result.distribution[1]).toBeCloseTo(4 / 9);
    expect(result.distribution[2]).toBeCloseTo(4 / 9);
  });

  it('conditions the distribution on reroll for a single die targeting seed', () => {
    const bird = makeBird({ diceCount: 1, target: 'seed', mode: 'multiple', reroll: true });
    const [result] = computeBird(bird, baseGameDice);

    expect(result.rerollApplied).toBe(true);
    expect(result.rerollProbability).toBeCloseTo(2 / 3);
    // rerolling everything but seed on a single die guarantees eventual success
    expect(result.successProb).toBeCloseTo(1);
    expect(result.failureProb).toBeCloseTo(0);
    expect(result.expectedValue).toBeCloseTo(1);
    expect(result.distribution[0]).toBeCloseTo(0);
    expect(result.distribution[1]).toBeCloseTo(1);
  });

  it('does not apply reroll when there are no non-matching faces to reroll away from', () => {
    const allMatchDice: Dice = { faces: [{ foods: ['seed'] }, { foods: ['seed', 'slug'] }] };
    const bird = makeBird({ diceCount: 1, target: 'seed', mode: 'multiple', reroll: true });
    const [result] = computeBird(bird, allMatchDice);

    expect(result.rerollApplied).toBe(false);
    expect(result.rerollProbability).toBe(0);
  });

  it('sums success across independent rolls when sumAcrossRolls is set', () => {
    const bird = makeBird({
      diceCount: 2,
      rolls: 2,
      target: 'seed',
      mode: 'multiple',
      sumAcrossRolls: true,
    });
    const [result] = computeBird(bird, baseGameDice);

    expect(sumProbs(result)).toBeCloseTo(1);
    expect(result.distribution).toHaveLength(2 * 2 + 1);
    // failure means zero successes across both rolls: dist[0]
    expect(result.failureProb).toBeCloseTo(result.distribution[0]);
    expect(result.successProb).toBeCloseTo(1 - result.distribution[0]);
  });

  it.each([
    { mode: 'multiple' as const, expected: 1 - (1 / 3) ** 4 },
    { mode: 'single' as const, expected: (2 / 3) ** 4 },
  ])('counts non-selected foods when summing with oppositeTarget ($mode)', ({ mode, expected }) => {
    const bird = makeBird({ diceCount: 2, rolls: 2, mode, sumAcrossRolls: true, oppositeTarget: true });
    const [result] = computeBird(bird, baseGameDice);

    // Seed misses 2/3 of the time, so four dice average 8/3 non-seed faces.
    expect(result.expectedValue).toBeCloseTo(8 / 3);
    expect(result.successProb).toBeCloseTo(expected);
  });

  it('needs only one all-clear roll for a single opposite success when withholding', () => {
    const bird = makeBird({
      diceCount: 2,
      rolls: 2,
      mode: 'single',
      sumAcrossRolls: true,
      oppositeTarget: true,
      withholdSuccess: true,
    });
    const [result] = computeBird(bird, baseGameDice);
    expect(result.successProb).toBeCloseTo((2 / 3) ** 2);
  });

  it('applies a matchTarget threshold across multiple rolls', () => {
    const bird = makeBird({
      diceCount: 2,
      rolls: 3,
      target: 'seed',
      mode: 'multiple',
      matchTarget: 2,
    });
    const [result] = computeBird(bird, baseGameDice);

    // at least 2 seed from six dice at p = 1/3
    expect(result.successProb).toBeCloseTo(1 - (2 / 3) ** 6 - 6 * (1 / 3) * (2 / 3) ** 5);
    // expectedValue for this branch is defined as goal * successProb
    expect(result.expectedValue).toBeCloseTo(2 * result.successProb);
  });

  it('iterates over dice counts from 1 to diceCount when iterateDice is set', () => {
    const bird = makeBird({ diceCount: 4, target: 'seed', mode: 'multiple', iterateDice: true });
    const results = computeBird(bird, baseGameDice);

    expect(results).toHaveLength(4);
    expect(results.map((r) => r.diceCount)).toEqual([1, 2, 3, 4]);
    results.forEach((r, i) => expect(r.successProb).toBeCloseTo(1 - (2 / 3) ** (i + 1)));
  });

  it('iterates over roll counts from 1 to rolls when iterateRolls is set', () => {
    const bird = makeBird({
      diceCount: 2,
      rolls: 3,
      target: 'seed',
      mode: 'multiple',
      sumAcrossRolls: true,
      iterateRolls: true,
    });
    const results = computeBird(bird, baseGameDice);

    expect(results).toHaveLength(3);
    // two dice per roll at p = 1/3
    results.forEach((r, i) => expect(r.expectedValue).toBeCloseTo((i + 1) * (2 / 3)));
  });

  it('works against a different dice type (Oceania expansion)', () => {
    const bird = makeBird({ diceCount: 3, target: 'nectar', mode: 'multiple' });
    const [result] = computeBird(bird, oceaniaExpansionDice);

    // nectar shows on 2 of 6 Oceania faces
    expect(result.successProb).toBeCloseTo(1 - (2 / 3) ** 3);
    expect(result.diceType).toBe(oceaniaExpansionDice);
  });
});

describe('computeBird - unhandled compute modes', () => {
  it('throws for an unrecognised computeMode', () => {
    const bird = makeBird({ computeMode: 'not-a-real-mode' as BirdConfig['computeMode'] });
    expect(() => computeBird(bird, baseGameDice)).toThrow(/Unhandled computeMode/);
  });
});
