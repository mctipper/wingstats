import type { AppRoute, AppState } from '@/types';
import { attachHoverTooltip } from '@/render/tooltip';

interface NavEntry {
  route: AppRoute;
  label: string;
  href: string;
  tooltip?: string;
}

const NAV_ENTRIES: NavEntry[] = [
  { route: 'wingstats', label: 'Wingstats', href: '#/' },
  { route: 'wato', label: 'WATO', href: '#/wato', tooltip: 'What are the odds?' },
  { route: 'byo', label: 'BYO', href: '#/byo', tooltip: 'Build Your Own' },
];

function buildSearchWrapper(state: AppState, onRender: () => void): HTMLDivElement {
  const searchWrapper = document.createElement('div');
  searchWrapper.className = 'search-wrapper';

  const searchIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  searchIcon.setAttribute('class', 'search-icon');
  searchIcon.setAttribute('width', '18');
  searchIcon.setAttribute('height', '18');
  searchIcon.setAttribute('viewBox', '0 0 24 24');
  searchIcon.setAttribute('fill', 'none');
  searchIcon.setAttribute('stroke', 'currentColor');
  searchIcon.setAttribute('stroke-width', '2');
  searchIcon.setAttribute('stroke-linecap', 'round');
  searchIcon.setAttribute('stroke-linejoin', 'round');
  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle.setAttribute('cx', '11');
  circle.setAttribute('cy', '11');
  circle.setAttribute('r', '8');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', '21');
  line.setAttribute('y1', '21');
  line.setAttribute('x2', '16.65');
  line.setAttribute('y2', '16.65');
  searchIcon.appendChild(circle);
  searchIcon.appendChild(line);

  const searchInput = document.createElement('input');
  searchInput.id = 'bird-search';
  searchInput.type = 'search';
  searchInput.placeholder = 'Filter by bird name or activation...';
  searchInput.value = state.searchQuery;

  const clearBtn = document.createElement('button');
  clearBtn.className = 'search-clear-btn';
  clearBtn.type = 'button';
  clearBtn.title = 'Clear search';
  clearBtn.textContent = '✕';
  clearBtn.style.display = state.searchQuery ? '' : 'none';
  clearBtn.onclick = () => {
    state.searchQuery = '';
    searchInput.value = '';
    clearBtn.style.display = 'none';
    onRender();
  };

  searchInput.oninput = () => {
    state.searchQuery = searchInput.value;
    clearBtn.style.display = searchInput.value ? '' : 'none';
    onRender();
  };

  searchWrapper.appendChild(searchIcon);
  searchWrapper.appendChild(searchInput);
  searchWrapper.appendChild(clearBtn);
  return searchWrapper;
}

function buildNavLinks(route: AppRoute): HTMLAnchorElement[] {
  return NAV_ENTRIES.filter((entry) => entry.route !== route).map((entry) => {
    const link = document.createElement('a');
    link.className = 'nav-link';
    link.href = entry.href;
    link.textContent = entry.label;
    if (entry.tooltip) {
      attachHoverTooltip(link, entry.tooltip);
    }
    return link;
  });
}

export function renderTopNavbar(topNav: HTMLElement, state: AppState): void {
  topNav.innerHTML = '';
  for (const link of buildNavLinks(state.route)) {
    topNav.appendChild(link);
  }
}

export function renderStickyBar(stickyWrap: HTMLElement, state: AppState, onRender: () => void): void {
  stickyWrap.innerHTML = '';

  if (state.route !== 'wingstats') {
    stickyWrap.style.display = 'none';
    stickyWrap.classList.remove('is-stuck');
    return;
  }

  stickyWrap.style.display = '';

  const inner = document.createElement('div');
  inner.className = 'sticky-bar-inner';

  const stickyNav = document.createElement('nav');
  stickyNav.className = 'app-nav sticky-nav';
  stickyNav.setAttribute('aria-label', 'Sticky navigation');
  for (const link of buildNavLinks(state.route)) {
    stickyNav.appendChild(link);
  }

  inner.appendChild(stickyNav);
  inner.appendChild(buildSearchWrapper(state, onRender));
  stickyWrap.appendChild(inner);
}

/*
the title, blurb, navbar + searchbar rendering
*/
export function renderShell(root: HTMLElement, state: AppState, onRender: () => void): void {
  const shell = document.createElement('div');
  shell.className = 'page-shell';

  const topNav = document.createElement('nav');
  topNav.className = 'top-navbar';
  topNav.setAttribute('aria-label', 'Primary navigation');
  renderTopNavbar(topNav, state);

  const header = document.createElement('header');
  header.className = 'app-header';

  const title = document.createElement('h1');
  title.className = 'app-title';
  title.textContent = 'Wingstats';

  const subtitle = document.createElement('h2');
  subtitle.className = 'app-subtitle';
  subtitle.textContent = 'For the boardgame ';
  subtitle.appendChild(document.createElement('em')).textContent = 'Wingspan';

  const blurb = document.createElement('p');
  blurb.className = 'app-blurb';
  blurb.textContent = 'Expected value and success probabilities for bird power activations that involve rolling dice.';

  header.appendChild(title);
  header.appendChild(subtitle);
  header.appendChild(blurb);

  const stickyWrap = document.createElement('div');
  stickyWrap.className = 'search-sticky-wrap';
  renderStickyBar(stickyWrap, state, onRender);

  const pageContent = document.createElement('div');
  pageContent.className = 'page-content';

  shell.appendChild(topNav);
  shell.appendChild(header);
  shell.appendChild(stickyWrap);
  shell.appendChild(pageContent);
  root.appendChild(shell);

  if (typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || state.route !== 'wingstats') {
          stickyWrap.classList.remove('is-stuck');
          topNav.classList.remove('is-merged');
          return;
        }
        const stuck = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        stickyWrap.classList.toggle('is-stuck', stuck);
        topNav.classList.toggle('is-merged', stuck);
      },
      { threshold: 0 },
    );
    observer.observe(topNav);
  }
}
