import type { AppRoute, AppState } from '@/types';
import { renderHeader, renderShell, renderTopNavbar } from '@/render/renderShell';
import { renderDetailContent } from '@/render/renderDetail';
import { renderWatoContent } from '@/render/renderWato';
import { renderByoContent } from '@/render/renderByo';
import { hideActiveTooltip } from '@/render/tooltip';
import { loadBirds } from '@/loader/birdLoader';
import { ComputeEngine } from '@/compute/computeEngine';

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
  const nextRoute = parseRoute(window.location.hash);
  const routeChanged = nextRoute !== state.route;
  state.route = nextRoute;
  hideActiveTooltip();

  const topNav = root.querySelector('.top-navbar') as HTMLElement | null;
  if (topNav) {
    renderTopNavbar(topNav, state, renderPageContent);
  }
  const header = root.querySelector('.app-header') as HTMLElement | null;
  if (header) {
    renderHeader(header, state.route);
  }
  renderPageContent();

  if (routeChanged) {
    window.scrollTo({ top: 0 });
  }
}

async function init() {
  state.birds = (await loadBirds()).sort((a, b) => a.name.localeCompare(b.name));
  renderShell(root, state, renderPageContent);
  renderPageContent();
  window.addEventListener('hashchange', handleRouteChange);
}

init().catch(console.error);
