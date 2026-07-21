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

  it('reports opposite success as the probability of zero hits when sumAcrossRolls + oppositeTarget', () => {
    const bird = makeBird({
      diceCount: 2,
      rolls: 2,
      target: 'seed',
      mode: 'multiple',
      sumAcrossRolls: true,
      oppositeTarget: true,
    });
    const [result] = computeBird(bird, baseGameDice);

    expect(result.successProb).toBeCloseTo(result.distribution[0]);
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

    expect(sumProbs(result)).toBeCloseTo(1);
    expect(result.successProb).toBeGreaterThan(0);
    expect(result.successProb).toBeLessThanOrEqual(1);
    // expectedValue for this branch is defined as goal * successProb
    expect(result.expectedValue).toBeCloseTo(2 * result.successProb);
  });

  it('iterates over dice counts from 1 to diceCount when iterateDice is set', () => {
    const bird = makeBird({ diceCount: 4, target: 'seed', mode: 'multiple', iterateDice: true });
    const results = computeBird(bird, baseGameDice);

    expect(results).toHaveLength(4);
    expect(results.map((r) => r.diceCount)).toEqual([1, 2, 3, 4]);
    // success probability should not decrease as more dice are added
    for (let i = 1; i < results.length; i++) {
      expect(results[i].successProb).toBeGreaterThanOrEqual(results[i - 1].successProb);
    }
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
    for (let i = 1; i < results.length; i++) {
      expect(results[i].expectedValue).toBeGreaterThanOrEqual(results[i - 1].expectedValue);
    }
  });

  it('works against a different dice type (Oceania expansion)', () => {
    const bird = makeBird({ diceCount: 3, target: 'nectar', mode: 'multiple' });
    const [result] = computeBird(bird, oceaniaExpansionDice);

    expect(sumProbs(result)).toBeCloseTo(1);
    expect(result.diceType).toBe(oceaniaExpansionDice);
  });
});

describe('computeBird - push-your-luck', () => {
  it('produces one entry per roll with monotonically decreasing success probability', () => {
    const bird = makeBird({
      computeMode: 'push-your-luck',
      diceCount: 2,
      rolls: 4,
      target: 'seed',
      mode: 'multiple',
    });
    const results = computeBird(bird, baseGameDice);

    expect(results).toHaveLength(4);
    expect(results.map((r) => r.stepNumber)).toEqual([1, 2, 3, 4]);
    for (let i = 1; i < results.length; i++) {
      expect(results[i].successProb).toBeLessThanOrEqual(results[i - 1].successProb);
    }
    for (const r of results) {
      expect(r.successProb + r.failureProb).toBeCloseTo(1);
    }
  });
});

describe('computeBird - match-x-within-y', () => {
  it('produces one entry per roll with success probability trending toward the goal', () => {
    const bird = makeBird({
      computeMode: 'match-x-within-y',
      diceCount: 2,
      rolls: 5,
      target: 'seed',
      matchTarget: 2,
      mode: 'multiple',
    });
    const results = computeBird(bird, baseGameDice);

    expect(results).toHaveLength(5);
    expect(results.map((r) => r.stepNumber)).toEqual([1, 2, 3, 4, 5]);
    for (const r of results) {
      expect(r.successProb + r.failureProb).toBeCloseTo(1);
      expect(r.successProb).toBeGreaterThanOrEqual(0);
      expect(r.successProb).toBeLessThanOrEqual(1);
    }
    // reaching the goal becomes at least as likely with more rolls available
    for (let i = 1; i < results.length; i++) {
      expect(results[i].successProb).toBeGreaterThanOrEqual(results[i - 1].successProb);
    }
  });
});

describe('computeBird - unique-foods', () => {
  it('returns one result per dice type with a distribution over unique food counts', () => {
    const bird = makeBird({ computeMode: 'unique-foods', diceCount: 3 });
    const results = computeBird(bird, baseGameDice);

    expect(results).toHaveLength(2);
    expect(results[0].diceType).toBe(baseGameDice);
    expect(results[1].diceType).toBe(oceaniaExpansionDice);

    for (const r of results) {
      const total = r.distribution.reduce((a, b) => a + b, 0);
      expect(total).toBeCloseTo(1);
      expect(r.successProb).toBeCloseTo(1 - r.distribution[0]);
      expect(r.failureProb).toBeCloseTo(r.distribution[0]);
    }
  });
});

describe('computeBird - unique-faces', () => {
  it('returns one result per dice type with a distribution capped at min(diceCount, numFaces)', () => {
    const bird = makeBird({ computeMode: 'unique-faces', diceCount: 8 });
    const results = computeBird(bird, baseGameDice);

    expect(results).toHaveLength(2);
    for (const r of results) {
      // baseGameDice/oceaniaExpansionDice both have 6 faces, so capped at 6
      expect(r.distribution).toHaveLength(7);
      const total = r.distribution.reduce((a, b) => a + b, 0);
      expect(total).toBeCloseTo(1);
    }
  });

  it('never exceeds diceCount unique faces when diceCount is small', () => {
    const bird = makeBird({ computeMode: 'unique-faces', diceCount: 2 });
    const results = computeBird(bird, baseGameDice);

    for (const r of results) {
      expect(r.distribution).toHaveLength(3);
    }
  });
});

describe('computeBird - unhandled compute modes', () => {
  it('throws for an unrecognised computeMode', () => {
    const bird = makeBird({ computeMode: 'not-a-real-mode' as BirdConfig['computeMode'] });
    expect(() => computeBird(bird, baseGameDice)).toThrow(/Unhandled computeMode/);
  });
});
