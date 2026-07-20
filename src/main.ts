import type { AppState } from '@/types';
import { handleRoute } from './router';
import { loadBirds } from './loader/birdLoader';
import { StrategyEngine } from './compute/strategyEngine';

const root = document.getElementById('app') as HTMLElement;
const state: AppState = {
  birds: [],
  engine: new StrategyEngine(),
  searchQuery: ''
};

async function init() {
  state.birds = (await loadBirds()).sort((a, b) => a.name.localeCompare(b.name));

  // Listen for hash changes
  window.addEventListener('hashchange', () => handleRoute(root, state));

  // Initial render
  handleRoute(root, state);
}

init().catch(console.error);
