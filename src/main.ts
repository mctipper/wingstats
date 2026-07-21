import type { AppState } from '@/types';
import { renderShell } from '@/render/renderShell';
import { renderDetailContent } from '@/render/renderDetail';
import { loadBirds } from './loader/birdLoader';
import { ComputeEngine } from './compute/computeEngine';

const root = document.getElementById('app') as HTMLElement;
const state: AppState = {
  birds: [],
  engine: new ComputeEngine(),
  searchQuery: '',
};

async function init() {
  state.birds = (await loadBirds()).sort((a, b) => a.name.localeCompare(b.name));
  renderShell(root, state, () => {
    const pc = root.querySelector('.page-content') as HTMLElement;
    if (!pc) return;
    pc.innerHTML = '';
    renderDetailContent(pc, state);
  });
  renderDetailContent(root.querySelector('.page-content') as HTMLElement, state);
}

init().catch(console.error);
