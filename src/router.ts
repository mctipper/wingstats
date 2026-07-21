import type { AppState } from '@/types';
import { renderOverviewView } from '@/render/renderMain';
import { renderDetailView } from '@/render/renderDetail';

export function handleRoute(root: HTMLElement, state: AppState) {
  const hash = window.location.hash.replace(/^#/, '');

  let pageContent = root.querySelector('.page-content') as HTMLElement | null;
  if (!pageContent) {
    pageContent = document.createElement('div');
    pageContent.className = 'page-content';
    root.appendChild(pageContent);
  }

  pageContent.innerHTML = '';

  if (hash.startsWith('detail')) {
    const birdSlug = hash.replace(/^detail\/?/, '') || null;
    const slug = birdSlug ? decodeURIComponent(birdSlug) : null;
    renderDetailView(pageContent, state.birds, state.engine, slug);
    return;
  }

  renderOverviewView(pageContent, state);
}
