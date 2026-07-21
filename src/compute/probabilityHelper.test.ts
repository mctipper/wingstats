import { describe, it, expect } from 'vitest';
import { ProbabilityHelper } from '@/compute/probabilityHelper';
import { baseGameDice } from '@/constants/dice';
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

describe('ProbabilityHelper.makePredicate', () => {
  it('matches a face containing the single target food', () => {
    const pred = ProbabilityHelper.makePredicate('seed');
    expect(pred({ foods: ['seed'] })).toBe(true);
    expect(pred({ foods: ['fish'] })).toBe(false);
  });

  it('matches on any of several comma-separated targets', () => {
    const pred = ProbabilityHelper.makePredicate('seed, slug');
    expect(pred({ foods: ['slug'] })).toBe(true);
    expect(pred({ foods: ['seed', 'slug'] })).toBe(true);
    expect(pred({ foods: ['fish'] })).toBe(false);
  });

  it('trims whitespace around each target', () => {
    const pred = ProbabilityHelper.makePredicate(' fish , rodent ');
    expect(pred({ foods: ['fish'] })).toBe(true);
    expect(pred({ foods: ['rodent'] })).toBe(true);
  });
});

describe('ProbabilityHelper.targetProbabilityPerFace', () => {
  it('computes the fraction of faces matching a single target on the base dice', () => {
    // seed appears on 2 of the 6 base dice faces (seed; seed+slug)
    const pred = ProbabilityHelper.makePredicate('seed');
    expect(ProbabilityHelper.targetProbabilityPerFace(baseGameDice, pred)).toBeCloseTo(2 / 6);
  });

  it('computes the fraction of faces matching a multi-food target', () => {
    // seed or slug appears on faces: seed, slug, seed+slug = 3 of 6
    const pred = ProbabilityHelper.makePredicate('seed,slug');
    expect(ProbabilityHelper.targetProbabilityPerFace(baseGameDice, pred)).toBeCloseTo(3 / 6);
  });

  it('returns 0 when no face matches', () => {
    const pred = ProbabilityHelper.makePredicate('nectar');
    expect(ProbabilityHelper.targetProbabilityPerFace(baseGameDice, pred)).toBe(0);
  });

  it('returns 1 when every face matches', () => {
    const custom: Dice = { faces: [{ foods: ['fish'] }, { foods: ['fish', 'seed'] }] };
    const pred = ProbabilityHelper.makePredicate('fish');
    expect(ProbabilityHelper.targetProbabilityPerFace(custom, pred)).toBe(1);
  });
});

describe('ProbabilityHelper.probExactly', () => {
  it('matches the binomial formula for a known case', () => {
    // C(2,1) * (1/3)^1 * (2/3)^1 = 4/9
    expect(ProbabilityHelper.probExactly(1, 2, 1 / 3)).toBeCloseTo(4 / 9);
  });

  it('returns (1-p)^n for k=0', () => {
    expect(ProbabilityHelper.probExactly(0, 3, 0.25)).toBeCloseTo(Math.pow(0.75, 3));
  });

  it('returns p^n for k=n', () => {
    expect(ProbabilityHelper.probExactly(3, 3, 0.25)).toBeCloseTo(Math.pow(0.25, 3));
  });

  it('returns 0 when k is negative', () => {
    expect(ProbabilityHelper.probExactly(-1, 3, 0.5)).toBe(0);
  });

  it('returns 0 when k exceeds n', () => {
    expect(ProbabilityHelper.probExactly(4, 3, 0.5)).toBe(0);
  });

  it('returns 1 for n=0, k=0 regardless of p', () => {
    expect(ProbabilityHelper.probExactly(0, 0, 0.7)).toBe(1);
  });
});

describe('ProbabilityHelper.distributionCounts', () => {
  it('produces a distribution that sums to 1', () => {
    const dist = ProbabilityHelper.distributionCounts(5, 0.4);
    const sum = dist.reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1);
    expect(dist).toHaveLength(6);
  });

  it('matches known binomial values for n=2, p=1/3', () => {
    const dist = ProbabilityHelper.distributionCounts(2, 1 / 3);
    expect(dist[0]).toBeCloseTo(4 / 9);
    expect(dist[1]).toBeCloseTo(4 / 9);
    expect(dist[2]).toBeCloseTo(1 / 9);
  });

  it('puts all mass on k=0 when p=0', () => {
    const dist = ProbabilityHelper.distributionCounts(4, 0);
    expect(dist[0]).toBe(1);
    expect(dist.slice(1).every((v) => v === 0)).toBe(true);
  });

  it('puts all mass on k=n when p=1', () => {
    const dist = ProbabilityHelper.distributionCounts(4, 1);
    expect(dist[4]).toBeCloseTo(1);
    expect(dist.slice(0, 4).every((v) => Math.abs(v) < 1e-12)).toBe(true);
  });

  it('handles n=0 by returning a single bin of probability 1', () => {
    const dist = ProbabilityHelper.distributionCounts(0, 0.5);
    expect(dist).toEqual([1]);
  });
});

describe('ProbabilityHelper.cumulativeSuccessDistribution', () => {
  it('returns [1] when rolls <= 0', () => {
    expect(ProbabilityHelper.cumulativeSuccessDistribution(3, 0, 0.5, false)).toEqual([1]);
    expect(ProbabilityHelper.cumulativeSuccessDistribution(3, -1, 0.5, false)).toEqual([1]);
  });

  it('sums to 1 and has the right length without withholding', () => {
    const dist = ProbabilityHelper.cumulativeSuccessDistribution(2, 2, 1 / 3, false);
    expect(dist).toHaveLength(2 * 2 + 1);
    expect(dist.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it('matches the manual convolution of two rolls of 2 dice at p=1/3 without withholding', () => {
    const dist = ProbabilityHelper.cumulativeSuccessDistribution(2, 2, 1 / 3, false);
    expect(dist[0]).toBeCloseTo(16 / 81);
    expect(dist[1]).toBeCloseTo(32 / 81);
    expect(dist[2]).toBeCloseTo(24 / 81);
    expect(dist[3]).toBeCloseTo(8 / 81);
    expect(dist[4]).toBeCloseTo(1 / 81);
  });

  it('sums to 1 and caps bins at diceCount when withholding successes', () => {
    const dist = ProbabilityHelper.cumulativeSuccessDistribution(2, 2, 1 / 3, true);
    expect(dist).toHaveLength(2 + 1);
    expect(dist.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it('matches manual withheld-success values for 2 dice, 2 rolls, p=1/3', () => {
    const dist = ProbabilityHelper.cumulativeSuccessDistribution(2, 2, 1 / 3, true);
    expect(dist[0]).toBeCloseTo(16 / 81);
    expect(dist[1]).toBeCloseTo(40 / 81);
    expect(dist[2]).toBeCloseTo(25 / 81);
  });

  it('produces a smaller max bin under withholding than without, for the same inputs', () => {
    const withhold = ProbabilityHelper.cumulativeSuccessDistribution(3, 4, 0.4, true);
    const noWithhold = ProbabilityHelper.cumulativeSuccessDistribution(3, 4, 0.4, false);
    expect(withhold.length).toBeLessThan(noWithhold.length);
  });
});

describe('ProbabilityHelper.computeJointDistribution', () => {
  it('sums to 1 and splits mass across the four categories without reroll', () => {
    const bird = makeBird({ reroll: false });
    const dp = ProbabilityHelper.computeJointDistribution(baseGameDice, 'seed', 'slug', 1, bird);

    const total = dp.flat().reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1);

    // faces: seed(a-only), slug(b-only), fish/cherry/rodent(neither), seed+slug(both)
    expect(dp[0][0]).toBeCloseTo(3 / 6); // neither
    expect(dp[1][0]).toBeCloseTo(1 / 6); // seed only
    expect(dp[0][1]).toBeCloseTo(1 / 6); // slug only
    expect(dp[1][1]).toBeCloseTo(1 / 6); // both
  });

  it('redistributes mass away from non-matching faces when reroll is active', () => {
    const bird = makeBird({ reroll: true, oppositeTarget: false });
    const dp = ProbabilityHelper.computeJointDistribution(baseGameDice, 'seed', 'slug', 1, bird);

    const total = dp.flat().reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1);

    // fish/cherry/rodent all reroll (get conditioned away from the neither bucket)
    expect(dp[0][0]).toBeCloseTo(0);
    expect(dp[1][0]).toBeCloseTo(1 / 3);
    expect(dp[0][1]).toBeCloseTo(1 / 3);
    expect(dp[1][1]).toBeCloseTo(1 / 3);
  });

  it('leaves the distribution unchanged when reroll faces are absent', () => {
    // every face matches "seed,slug,fish,cherry,rodent" so there is nothing to reroll
    const bird = makeBird({ reroll: true, oppositeTarget: false });
    const dpNoReroll = ProbabilityHelper.computeJointDistribution(
      { faces: [{ foods: ['seed'] }, { foods: ['slug'] }] },
      'seed',
      'slug',
      1,
      { ...bird, reroll: false }
    );
    const dpWithReroll = ProbabilityHelper.computeJointDistribution(
      { faces: [{ foods: ['seed'] }, { foods: ['slug'] }] },
      'seed',
      'slug',
      1,
      bird
    );
    expect(dpWithReroll).toEqual(dpNoReroll);
  });

  it('builds a larger joint distribution grid for multiple rolls', () => {
    const bird = makeBird({ reroll: false });
    const dp = ProbabilityHelper.computeJointDistribution(baseGameDice, 'seed', 'slug', 3, bird);
    expect(dp).toHaveLength(4);
    expect(dp[0]).toHaveLength(4);
    const total = dp.flat().reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1);
  });
});
