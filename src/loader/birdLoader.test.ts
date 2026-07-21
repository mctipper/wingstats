import { describe, it, expect } from 'vitest';
import { loadBirds } from '@/loader/birdLoader';
import type { BirdConfig } from '@/types';

describe('loadBirds', () => {
  it('resolves without throwing and returns a BirdConfig array', async () => {
    let birds: BirdConfig[] = [];
    await expect(
      (async () => {
        birds = await loadBirds();
      })()
    ).resolves.not.toThrow();

    expect(Array.isArray(birds)).toBe(true);
  });
});
