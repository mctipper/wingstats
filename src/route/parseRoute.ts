import type { AppRoute } from '@/types';

/** Maps a location hash to a route; anything unrecognised falls back to the home page. */
export function parseRoute(hash: string): AppRoute {
  const normalized = hash.replace(/^#\/?/, '').replace(/\/+$/, '').toLowerCase();
  if (normalized === 'wato') return 'wato';
  if (normalized === 'byo') return 'byo';
  return 'wingstats';
}
