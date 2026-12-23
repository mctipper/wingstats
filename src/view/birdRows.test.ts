import { describe, expect, it } from 'vitest';
import { buildRowsForResult } from '@/view/birdRows';
import { baseGameDice } from '@/constants/dice';
import type { BirdConfig, ComputeResult, TableRow } from '@/types';

/** Builds a minimal bird, overriding only what a case cares about. */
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

/** A hand-written result, so row layout is tested independently of the engine. */
function makeResult(overrides: Partial<ComputeResult> = {}): ComputeResult {
  return {
    diceCount: 2,
    diceType: baseGameDice,
    distribution: [0.5, 0, 0.5],
    failureProb: 0.5,
    successProb: 0.5,
    expectedValue: 1,
    ...overrides,
  };
}

/** Which rows are flagged as the headline outcome. */
const overallFlags = (rows: string[][]) => rows.map((row) => !!(row as TableRow)._isOverall);

describe('buildRowsForResult', () => {
  it('lists an overall row then each non-zero gain for multiple successes', () => {
    const rows = buildRowsForResult(makeBird(), makeResult(), 0);
    expect(rows.map((r) => [...r])).toEqual([
      ['Overall', '50.00%', '1.0000'],
      ['0 gain', '50.00%', ''],
      ['2 gain', '50.00%', ''],
    ]);
    expect(overallFlags(rows)).toEqual([true, false, false]);
  });

  it('gives only the overall row for a single success', () => {
    const rows = buildRowsForResult(makeBird({ mode: 'single' }), makeResult(), 0);
    expect(rows).toHaveLength(1);
  });

  it('labels each iterated dice count, singular and plural', () => {
    const bird = makeBird({ mode: 'single', iterateDice: true });
    expect(buildRowsForResult(bird, makeResult({ diceCount: 1 }), 0)[0][0]).toBe('1 die');
    expect(buildRowsForResult(bird, makeResult(), 1)[0][0]).toBe('2 dice');
  });

  it('hides match-x EV unless the bird forces it', () => {
    const bird = makeBird({ computeMode: 'match-x-within-y' });
    expect(buildRowsForResult(bird, makeResult({ stepNumber: 1 }), 0)[0]).toEqual(
      Object.assign(['After 1 Roll', '50.00%', '—'], { _isOverall: true })
    );
    expect(buildRowsForResult({ ...bird, forceDisplayEV: true }, makeResult(), 1)[0][2]).toBe('1.0000');
  });

  it('falls back to the index when a push-your-luck step number is missing', () => {
    const rows = buildRowsForResult(makeBird({ computeMode: 'push-your-luck' }), makeResult(), 1);
    expect(rows[0][0]).toBe('Stop after 2 Rolls');
  });

  it('skips the zero bucket and empty buckets for unique counts', () => {
    const rows = buildRowsForResult(makeBird({ computeMode: 'unique-faces' }), makeResult(), 0);
    expect(rows.map((r) => r[0])).toEqual(['Overall', '2 unique']);
  });
});
