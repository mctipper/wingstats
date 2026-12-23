import type { AppRoute, AppState } from '@/types';
import { attachHoverTooltip } from '@/render/tooltip';

interface NavEntry {
  route: AppRoute;
  label: string;
  href: string;
  tooltip?: string;
}

interface HeaderContent {
  title: string;
  blurb: string;
}

const NAV_ENTRIES: NavEntry[] = [
  { route: 'wingstats', label: 'Wingstats', href: '#/' },
  { route: 'wato', label: 'WATO', href: '#/wato', tooltip: 'What are the odds?' },
  { route: 'byo', label: 'BYO', href: '#/byo', tooltip: 'Build Your Own' },
];

const HEADER_CONTENT: Record<AppRoute, HeaderContent> = {
  wingstats: {
    title: 'Wingstats',
    blurb: 'Expected value and success probabilities for bird power activations that involve rolling dice.',
  },
  wato: {
    title: 'What are the odds?',
    blurb: 'Compute exact single-roll probabilities for custom dice faces or combined food conditions.',
  },
  byo: {
    title: 'Build Your Own',
    blurb: 'Load an existing bird power as a starting point, or build your own from scratch, then inspect its probability breakdown and expected value.',
  },
};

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

/**
 * Builds every navigation link, marking the current route as disabled rather
 * than removing it so the navbar always keeps the same shape.
 */
function buildNavLinks(route: AppRoute): HTMLAnchorElement[] {
  return NAV_ENTRIES.map((entry) => {
    const link = document.createElement('a');
    link.className = 'nav-link';
    link.href = entry.href;
    link.textContent = entry.label;

    if (entry.route === route) {
      link.classList.add('is-active');
      link.setAttribute('aria-current', 'page');
      link.setAttribute('aria-disabled', 'true');
      link.tabIndex = -1;
      link.addEventListener('click', (event) => event.preventDefault());
    } else if (entry.tooltip) {
      attachHoverTooltip(link, entry.tooltip);
    }

    return link;
  });
}

/**
 * Renders the persistent navigation bar. The Wingstats search lives inside the
 * bar on the right so there is a single navigation surface on every route.
 */
export function renderTopNavbar(topNav: HTMLElement, state: AppState, onRender: () => void): void {
  topNav.innerHTML = '';

  const links = document.createElement('div');
  links.className = 'app-nav';
  for (const link of buildNavLinks(state.route)) {
    links.appendChild(link);
  }
  topNav.appendChild(links);

  if (state.route === 'wingstats') {
    topNav.appendChild(buildSearchWrapper(state, onRender));
  }
}

/** Renders the route-specific page heading beneath the navbar. */
export function renderHeader(header: HTMLElement, route: AppRoute): void {
  header.innerHTML = '';
  const content = HEADER_CONTENT[route];

  const title = document.createElement('h1');
  title.className = 'app-title';
  title.textContent = content.title;

  const subtitle = document.createElement('h2');
  subtitle.className = 'app-subtitle';
  subtitle.textContent = 'For the boardgame ';
  subtitle.appendChild(document.createElement('em')).textContent = 'Wingspan';

  const blurb = document.createElement('p');
  blurb.className = 'app-blurb';
  blurb.textContent = content.blurb;

  header.appendChild(title);
  header.appendChild(subtitle);
  header.appendChild(blurb);
}

/** Renders the persistent shell: navbar, page header and page content. */
export function renderShell(root: HTMLElement, state: AppState, onRender: () => void): void {
  const shell = document.createElement('div');
  shell.className = 'page-shell';

  const topNav = document.createElement('nav');
  topNav.className = 'top-navbar';
  topNav.setAttribute('aria-label', 'Primary navigation');
  renderTopNavbar(topNav, state, onRender);

  const header = document.createElement('header');
  header.className = 'app-header';
  renderHeader(header, state.route);

  const pageContent = document.createElement('div');
  pageContent.className = 'page-content';

  shell.appendChild(topNav);
  shell.appendChild(header);
  shell.appendChild(pageContent);
  root.appendChild(shell);
}
