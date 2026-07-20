import type { AppState, DiceRollStrategy } from '@/types';
import { renderOverviewView } from '@/render/renderMain';
import { renderStrategyView } from '@/render/renderStrategy';

export function handleRoute(root: HTMLElement, state: AppState) {
  const hash = window.location.hash.replace(/^#/, '');

  // Ensure we always have a clean reference to the target container
  let pageContent = root.querySelector('.page-content') as HTMLElement | null;
  if (!pageContent) {
    pageContent = document.createElement('div');
    pageContent.className = 'page-content';
    root.appendChild(pageContent);
  }

  // Clear existing content BEFORE rendering new view
  pageContent.innerHTML = '';

  if (hash.startsWith('strategy/')) {
    const parts = hash.replace(/^strategy\//, '').split('/').filter(Boolean);
    const strategyStr = decodeURIComponent(parts[0] ?? '');
    const birdSlug = parts[1] ? decodeURIComponent(parts[1]) : null;

    if (strategyStr) {
      const strategy = strategyStr as DiceRollStrategy;
      renderStrategyView(pageContent, state.birds, state.engine, strategy, birdSlug);
      return;
    }
  }

  renderOverviewView(pageContent, state);
}
