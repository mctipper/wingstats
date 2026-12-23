import { describe, expect, it } from 'vitest';
import birdsData from '@/data/birds.json';
import { computeBird } from '@/compute/computeHelper';
import { baseGameDice } from '@/constants/dice';
import type { BirdConfig } from '@/types';

const birds = birdsData as BirdConfig[];
const summed = birds.filter((b) => b.sumAcrossRolls);

/** Looks up a catalogue bird, failing loudly if it has been renamed. */
function findBird(name: string): BirdConfig {
  const bird = birds.find((b) => b.name === name);
  if (!bird) throw new Error(`No catalogue bird named ${name}`);
  return bird;
}

describe('summed powers', () => {
  it.each(summed)('$name declares matchTarget as its maximum score', (bird) => {
    expect(bird.matchTarget).toBe(bird.diceCount * bird.rolls);
  });

  it('keeps summing on the first row when iterating rolls', () => {
    const bird: BirdConfig = { ...findBird('Tufted Puffin'), iterateDice: false, iterateRolls: true, mode: 'single' };
    const [first] = computeBird(bird, baseGameDice);
    // Summed rows report the mean score: four dice, fish on 1 face in 6.
    expect(first.expectedValue).toBeCloseTo(4 / 6, 12);
  });

  it('covers every Yellowhead score from 0 to 10', () => {
    const [result] = computeBird(findBird('Yellowhead'), baseGameDice);
    expect(result.distribution).toHaveLength(11);
    expect(result.distribution[10]).toBeGreaterThan(0);
  });

  it('covers every Tufted Puffin score for 1 to 4 dice, without reroll', () => {
    const results = computeBird(findBird('Tufted Puffin'), baseGameDice);
    expect(results.map((r) => r.distribution.length - 1)).toEqual([3, 6, 9, 12]);
    expect(results.some((r) => r.rerollApplied)).toBe(false);
  });
});
