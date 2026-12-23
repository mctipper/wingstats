import { describe, expect, it } from 'vitest';
import { parseRoute } from '@/route/parseRoute';

describe('parseRoute', () => {
  it.each(['#/wato', '#wato', '#/WATO', '#/wato//'])('reads %s as the WATO page', (hash) => {
    expect(parseRoute(hash)).toBe('wato');
  });

  it('reads the BYO page', () => {
    expect(parseRoute('#/byo/')).toBe('byo');
  });

  it.each(['', '#', '#/', '#/unknown', '#/wato/extra'])('falls back to the home page for "%s"', (hash) => {
    expect(parseRoute(hash)).toBe('wingstats');
  });
});
