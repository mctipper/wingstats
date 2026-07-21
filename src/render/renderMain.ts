import type { AppState, BirdConfig, IComputeEngine, RenderedBirdSummary } from '@/types';
import { getBirdAnchorId, formatPercent } from '@/utils';

export function buildBirdSummary(bird: BirdConfig, engine: IComputeEngine): RenderedBirdSummary {
  const results = engine.compute(bird);
  const primary = results[0];

  if (bird.iterateDice) {
    return {
      dice: results.map(r => `${r.diceCount} ${r.diceCount > 1 ? 'dice' : 'die'}`).join('<br>'),
      ev: results.map(r => r.expectedValue.toFixed(4)).join('<br>'),
      success: results.map(r => formatPercent(r.successProb)).join('<br>'),
    };
  }

  switch (bird.computeMode) {
    case 'push-your-luck':
      return {
        dice: results.map(r => `Stop after ${r.stepNumber ?? 1}`).join('<br>'),
        ev: results.map(r => r.expectedValue.toFixed(4)).join('<br>'),
        success: results.map(r => formatPercent(r.successProb)).join('<br>'),
      };
    case 'match-x-within-y':
      return {
        dice: results.map(r => `After ${r.stepNumber ?? 1}`).join('<br>'),
        ev: results.map(r => `${bird.forceDisplayEV ? r.expectedValue.toFixed(4) : '—'}`).join('<br>'),
        success: results.map(r => formatPercent(r.successProb)).join('<br>'),
      };
    case 'unique-foods':
    case 'unique-faces':
      return {
        dice: results.map(r => r.diceType.name ?? 'Unknown').join('<br>'),
        ev: results.map(r => r.expectedValue.toFixed(4)).join('<br>'),
        success: results.map(r => formatPercent(r.successProb)).join('<br>'),
      };
    default:
      return {
        dice: primary ? `${primary.diceCount}` : '—',
        ev: primary ? primary.expectedValue.toFixed(4) : '—',
        success: primary ? formatPercent(primary.successProb) : '—',
      };
  }
}

function initialiseOverview(container: HTMLElement) {
  const table = container.querySelector('table');
  const thead = table?.querySelector('thead');
  if (!thead) return;

  thead.innerHTML = '';
  const row = document.createElement('tr');

  const headers = [
    { label: 'Bird', tooltip: null },
    { label: 'Dice', tooltip: null },
    { label: 'EV', tooltip: "The 'Expected Value' a player can statistically expect per activation, based on probability and the value of success" },
    { label: 'Prob.', tooltip: null },
  ];

  headers.forEach(({ label, tooltip }) => {
    const th = document.createElement('th');
    th.style.cssText = 'border: 1px solid #ddd; padding: 8px; background: #f8f8f8; text-align: left;';

    if (tooltip) {
      const wrapper = document.createElement('div');
      wrapper.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 6px;';

      const span = document.createElement('span');
      span.textContent = label;

      const infoBtn = document.createElement('button');
      infoBtn.textContent = '?';
      infoBtn.type = 'button';
      infoBtn.title = tooltip;
      infoBtn.style.cssText = `
        background: #e0e0e0;
        border: none;
        border-radius: 50%;
        width: 16px;
        height: 16px;
        font-size: 10px;
        font-weight: bold;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #333;
      `;

      infoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        alert(tooltip);
      });

      wrapper.appendChild(span);
      wrapper.appendChild(infoBtn);
      th.appendChild(wrapper);
    } else {
      th.textContent = label;
    }

    row.appendChild(th);
  });

  thead.appendChild(row);
}

export function updateTableRows(state: AppState, container: HTMLElement) {
  const tbody = container.querySelector('#bird-table-body') as HTMLTableSectionElement | null;
  if (!tbody) return;

  tbody.innerHTML = '';
  const query = state.searchQuery.trim().toLowerCase();
  const visibleRows = state.birds.filter((b) => b.name.toLowerCase().includes(query));

  visibleRows.forEach((bird) => {
    const summary = buildBirdSummary(bird, state.engine);
    const row = document.createElement('tr');
    const birdSlug = getBirdAnchorId(bird.name);

    const cells = [
      { key: 'bird', val: bird.name, isLink: true },
      { key: 'dice', val: summary.dice },
      { key: 'ev', val: summary.ev },
      { key: 'success', val: summary.success },
    ];

    cells.forEach(({ val, isLink }) => {
      const td = document.createElement('td');
      td.style.cssText = 'border: 1px solid #ddd; padding: 8px; white-space: pre-wrap;';

      if (isLink) {
        const a = document.createElement('a');
        a.href = `#detail/${encodeURIComponent(birdSlug)}`;
        a.textContent = val;
        a.style.color = '#2563eb';
        a.style.cursor = 'pointer';

        a.onclick = (e) => {
          e.preventDefault();
          const targetHash = a.getAttribute('href')!;
          if (window.location.hash === targetHash) {
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          } else {
            window.location.hash = targetHash;
          }
        };
        td.appendChild(a);
      } else {
        td.innerHTML = val;
      }
      row.appendChild(td);
    });
    tbody.appendChild(row);
  });
}

export function renderOverviewView(container: HTMLElement, state: AppState) {
  container.innerHTML = `
    <p>Browse or search birds by name. Click a bird to view detailed statistics.</p>
    <p><a href="#detail" style="color: #2563eb;">View all bird details →</a></p>
    <input id="bird-search" type="search" placeholder="Search birds by name" />
    <table id="bird-table"><thead></thead><tbody id="bird-table-body"></tbody></table>
  `;

  initialiseOverview(container);

  const search = container.querySelector('#bird-search') as HTMLInputElement;
  search.value = state.searchQuery;
  search.oninput = () => {
    state.searchQuery = search.value;
    updateTableRows(state, container);
  };

  updateTableRows(state, container);
}
