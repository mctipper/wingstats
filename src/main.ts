import type { AppRoute, AppState } from '@/types';
import { renderShell, renderStickyBar, renderTopNavbar } from '@/render/renderShell';
import { renderDetailContent } from '@/render/renderDetail';
import { renderWatoContent } from '@/render/renderWato';
import { renderByoContent } from '@/render/renderByo';
import { loadBirds } from './loader/birdLoader';
import { ComputeEngine } from './compute/computeEngine';

export function parseRoute(hash: string): AppRoute {
  const normalized = hash.replace(/^#\/?/, '').replace(/\/+$/, '').toLowerCase();
  if (normalized === 'wato') return 'wato';
  if (normalized === 'byo') return 'byo';
  return 'wingstats';
}

const root = document.getElementById('app') as HTMLElement;
const state: AppState = {
  birds: [],
  engine: new ComputeEngine(),
  searchQuery: '',
  route: parseRoute(window.location.hash),
};

function renderPageContent() {
  const pc = root.querySelector('.page-content') as HTMLElement | null;
  if (!pc) return;
  pc.innerHTML = '';

  switch (state.route) {
    case 'wato':
      renderWatoContent(pc);
      break;
    case 'byo':
      renderByoContent(pc, state.birds);
      break;
    case 'wingstats':
    default:
      renderDetailContent(pc, state);
      break;
  }
}

function handleRouteChange() {
  state.route = parseRoute(window.location.hash);
  const topNav = root.querySelector('.top-navbar') as HTMLElement | null;
  if (topNav) {
    renderTopNavbar(topNav, state);
    topNav.classList.remove('is-merged');
  }
  const stickyWrap = root.querySelector('.search-sticky-wrap') as HTMLElement | null;
  if (stickyWrap) {
    renderStickyBar(stickyWrap, state, renderPageContent);
  }
  renderPageContent();
}

async function init() {
  state.birds = (await loadBirds()).sort((a, b) => a.name.localeCompare(b.name));
  renderShell(root, state, renderPageContent);
  renderPageContent();
  window.addEventListener('hashchange', handleRouteChange);
}

init().catch(console.error);
