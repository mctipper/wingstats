import { describe, it, expect } from 'vitest';
import { loadBirds } from '@/loader/birdLoader';
import birdsData from '@/data/birds.json';

describe('loadBirds', () => {
  it('resolves with every bird in the catalogue', async () => {
    await expect(loadBirds()).resolves.toEqual(birdsData);
  });
});
