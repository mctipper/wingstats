import { describe, expect, it } from 'vitest';
import { ComputeEngine } from '@/compute/computeEngine';
import { computeBird } from '@/compute/computeHelper';
import { baseGameDice } from '@/constants/dice';
import type { BirdConfig } from '@/types';

describe('ComputeEngine', () => {
  it('computes with the base game dice, whatever the expansion of the bird', () => {
    const bird: BirdConfig = {
      name: 'Test Bird',
      wingsearchId: 1,
      expansion: 'Oceania',
      computeMode: 'roll-any-x-dice',
      diceCount: 2,
      rolls: 1,
      target: 'nectar',
      mode: 'single',
    };
    const results = new ComputeEngine().compute(bird);

    expect(results).toEqual(computeBird(bird, baseGameDice));
    expect(results[0].successProb).toBe(0);
  });
});
