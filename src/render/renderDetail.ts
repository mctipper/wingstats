import type { AppState, BirdConfig, Food, ComputeResult, TableRow } from '@/types';
import { formatPercent, camelCaseDisplay } from '@/utils';
import { ProbabilityHelper } from '@/compute/probabilityHelper';

const EV_TOOLTIP = "The 'Expected Value' a player can statistically expect per activation, based on probability and the value of success";
const OVERALL_PROB_TOOLTIP = "The probability of any success outcome";

function markOverall(row: string[]): TableRow {
  const r = row as TableRow;
  r._isOverall = true;
  return r;
}

// shared floating tooltip element
let _tooltipEl: HTMLDivElement | null = null;

function getTooltipEl(): HTMLDivElement {
  if (!_tooltipEl) {
    _tooltipEl = document.createElement('div');
    _tooltipEl.className = 'tooltip-popup';
    _tooltipEl.style.display = 'none';
    document.body.appendChild(_tooltipEl);
    document.addEventListener('click', () => {
      if (_tooltipEl) _tooltipEl.style.display = 'none';
    });
  }
  return _tooltipEl;
}

function buildTargetDetails(bird: BirdConfig): string {
  const targets = bird.target.split(',').map((target) => (target.toUpperCase())).join(', ');
  if (bird.computeMode !== 'unique-foods' && bird.computeMode !== 'unique-faces') {
    return `Target${bird.target.includes(',') ? 's' : ''}: ${targets}`;
  }
  return '';
}

function buildKeyDetails(bird: BirdConfig): string {
  const details: string[] = [];

  if (bird.computeMode === 'push-your-luck' || (bird.computeMode === 'roll-any-x-dice' && !bird.iterateDice)) details.push(`Dice: ${bird.diceCount}`);
  if (bird.computeMode === 'match-x-within-y') details.push(`Match: ${bird.matchTarget}`);
  if (bird.rolls && bird.rolls > 1) details.push(`Rolls: ${bird.rolls}`);
  if (bird.sumAcrossRolls) details.push(`Sum Across Rolls`);
  if (bird.oppositeTarget) details.push('Targetting Opposite');

  return details.join(' • ');
}

function createTooltipBtn(tooltip: string, small = false): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '?';
  btn.title = tooltip;
  btn.className = `tooltip-btn ${small ? 'tooltip-btn--sm' : 'tooltip-btn--md'}`;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const tip = getTooltipEl();
    tip.textContent = tooltip;
    tip.style.display = 'block';
    const rect = btn.getBoundingClientRect();
    const left = Math.min(rect.left, window.innerWidth - 260);
    tip.style.left = `${left + window.scrollX}px`;
    tip.style.top = `${rect.bottom + 8 + window.scrollY}px`;
  });
  return btn;
}

function createTable(
  headers: string[],
  rows: Array<Array<string>>,
  options?: { headerTooltips?: (string | null)[]; overallProbTooltip?: string }
): HTMLTableElement {
  const table = document.createElement('table');
  table.className = 'stats-table';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  headers.forEach((header, i) => {
    const tooltip = options?.headerTooltips?.[i] ?? null;
    const th = document.createElement('th');

    if (tooltip) {
      const wrapper = document.createElement('div');
      wrapper.className = 'th-tooltip-wrapper';
      const span = document.createElement('span');
      span.textContent = header;
      wrapper.appendChild(span);
      wrapper.appendChild(createTooltipBtn(tooltip));
      th.appendChild(wrapper);
    } else {
      th.textContent = header;
    }
    headRow.appendChild(th);
  });
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  rows.forEach((rowValues) => {
    const row = document.createElement('tr');
    const isOverall = !!(rowValues as TableRow)._isOverall;
    if (isOverall) row.classList.add('overall');

    rowValues.forEach((value, colIndex) => {
      const cell = document.createElement(colIndex === 0 ? 'th' : 'td');

      const isProbCol = colIndex === 1;
      if (isOverall && isProbCol && options?.overallProbTooltip) {
        const wrapper = document.createElement('span');
        wrapper.className = 'cell-tooltip-wrapper';
        const span = document.createElement('span');
        span.textContent = value;
        wrapper.appendChild(span);
        wrapper.appendChild(createTooltipBtn(options.overallProbTooltip, true));
        cell.appendChild(wrapper);
      } else {
        cell.textContent = value;
      }

      row.appendChild(cell);
    });
    tbody.appendChild(row);
  });
  table.appendChild(tbody);

  return table;
}

function buildSimpleTable(
  headers: [string, string],
  rows: Array<[string, string]>
): HTMLTableElement {
  const table = document.createElement('table');
  table.className = 'stats-table';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  headers.forEach((header) => {
    const th = document.createElement('th');
    th.textContent = header;
    headRow.appendChild(th);
  });
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  rows.forEach(([label, val]) => {
    const row = document.createElement('tr');
    const th = document.createElement('th');
    th.textContent = label;
    const td = document.createElement('td');
    td.textContent = val;
    row.appendChild(th);
    row.appendChild(td);
    tbody.appendChild(row);
  });
  table.appendChild(tbody);
  return table;
}

function appendCrossSection(container: HTMLElement, bird: BirdConfig, result: ComputeResult): void {
  if (!bird.crossSection || !bird.target.includes(',') || bird.target.split(',').map((item) => item.trim()).length !== 2) {
    return;
  }

  const targets = bird.target.split(',').map((item) => item.trim());
  const [firstTarget, secondTarget] = targets;
  const firstLabel = firstTarget.toUpperCase();
  const secondLabel = secondTarget.toUpperCase();
  const n = result.diceCount;
  const dp = ProbabilityHelper.computeJointDistribution(result.diceType, firstTarget as Food, secondTarget as Food, n, bird);

  const crossDiv = document.createElement('div');
  crossDiv.className = 'cross-section';

  const toggleBtn = document.createElement('button');
  toggleBtn.className = 'cross-section-toggle';
  toggleBtn.textContent = '▶ Cross-Section';
  crossDiv.appendChild(toggleBtn);

  const body = document.createElement('div');
  body.style.display = 'none';

  // joint distribution rows
  const jointRows: Array<[string, string, string]> = [];
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= n; j += 1) {
      if (i + j > n) continue;
      const prob = dp[i][j] || 0;
      if (prob < 0.00005) continue;
      jointRows.push([`${i} ${firstLabel}`, `${j} ${secondLabel}`, formatPercent(prob)]);
    }
  }

  // Marginal A: P(A=i)
  const marginalA: Array<[string, string]> = [];
  for (let i = 0; i <= n; i += 1) {
    let prob = 0;
    for (let j = 0; j <= n - i; j += 1) {
      prob += dp[i][j] || 0;
    }
    if (prob >= 0.00005) marginalA.push([`${i} ${firstLabel}`, formatPercent(prob)]);
  }

  // Marginal B: P(B=j)
  const marginalB: Array<[string, string]> = [];
  for (let j = 0; j <= n; j += 1) {
    let prob = 0;
    for (let i = 0; i <= n - j; i += 1) {
      prob += dp[i][j] || 0;
    }
    if (prob >= 0.00005) marginalB.push([`${j} ${secondLabel}`, formatPercent(prob)]);
  }

  // "joint" table, normalised
  const jointTitle = document.createElement('div');
  jointTitle.className = 'cross-section-sub-title';
  jointTitle.textContent = 'Probability of each outcome';
  body.appendChild(jointTitle);

  const jointTable = document.createElement('table');
  jointTable.className = 'stats-table';
  const jointThead = document.createElement('thead');
  const jointHeadRow = document.createElement('tr');
  [firstLabel, secondLabel, 'Prob.'].forEach((h) => {
    const th = document.createElement('th');
    th.textContent = h;
    jointHeadRow.appendChild(th);
  });
  jointThead.appendChild(jointHeadRow);
  jointTable.appendChild(jointThead);
  const jointTbody = document.createElement('tbody');
  jointRows.forEach(([a, b, p]) => {
    const row = document.createElement('tr');
    [a, b, p].forEach((val, idx) => {
      const cell = document.createElement(idx === 0 ? 'th' : 'td');
      cell.textContent = val;
      row.appendChild(cell);
    });
    jointTbody.appendChild(row);
  });
  jointTable.appendChild(jointTbody);
  body.appendChild(jointTable);

  // marginal A table
  const marginalATitle = document.createElement('div');
  marginalATitle.className = 'cross-section-sub-title';
  marginalATitle.textContent = `Marginal: ${firstLabel}`;
  body.appendChild(marginalATitle);
  body.appendChild(buildSimpleTable([firstLabel, 'Prob.'], marginalA));

  // marginal B table
  const marginalBTitle = document.createElement('div');
  marginalBTitle.className = 'cross-section-sub-title';
  marginalBTitle.textContent = `Marginal: ${secondLabel}`;
  body.appendChild(marginalBTitle);
  body.appendChild(buildSimpleTable([secondLabel, 'Prob.'], marginalB));

  toggleBtn.addEventListener('click', () => {
    const isOpen = body.style.display !== 'none';
    body.style.display = isOpen ? 'none' : 'block';
    toggleBtn.textContent = `${isOpen ? '▶' : '▼'} Cross-Section`;
  });

  crossDiv.appendChild(body);
  container.appendChild(crossDiv);
}

function buildRowsForResult(bird: BirdConfig, result: ComputeResult, index: number): Array<Array<string>> {
  const rows: Array<Array<string>> = [];

  switch (bird.computeMode) {
    case 'match-x-within-y': {
      const stepNumber = result.stepNumber ?? index + 1;
      rows.push(markOverall([`After ${stepNumber} Roll${stepNumber === 1 ? '' : 's'}`, formatPercent(result.successProb), bird.forceDisplayEV ? result.expectedValue.toFixed(4) : '—']));
      break;
    }
    case 'push-your-luck': {
      const stopAfter = result.stepNumber ?? index + 1;
      rows.push(markOverall([`Stop after ${stopAfter} Roll${stopAfter === 1 ? '' : 's'}`, formatPercent(result.successProb), result.expectedValue.toFixed(4)]));
      break;
    }
    case 'unique-foods':
    case 'unique-faces': {
      rows.push(markOverall(['Overall', formatPercent(result.successProb), result.expectedValue.toFixed(4)]));
      if (result.distribution?.length) {
        for (let count = 1; count < result.distribution.length; count += 1) {
          const prob = result.distribution[count] || 0;
          if (!prob) continue;
          rows.push([`${count} unique`, formatPercent(prob), '']);
        }
      }
      break;
    }
    default: {
      if (bird.mode === 'single' && bird.iterateDice) {
        const ev = result.expectedValue || 0;
        const prob = result.successProb || 0;
        rows.push([`${result.diceCount} di${result.diceCount === 1 ? '' : 'c'}e`, formatPercent(prob), ev.toFixed(4)]);
      } else if (bird.mode === 'multiple' && result.distribution?.length > 0) {
        rows.push(markOverall(['Overall', formatPercent(result.successProb), result.expectedValue.toFixed(4)]));
        for (let count = 0; count < result.distribution.length; count += 1) {
          const prob = result.distribution[count] || 0;
          if (!prob) continue;
          rows.push([`${count} gain`, formatPercent(prob), '']);
        }
      } else {
        rows.push(markOverall(['Overall', formatPercent(result.successProb), result.expectedValue.toFixed(4)]));
      }
    }
  }

  return rows;
}

function renderTable(
  container: HTMLElement,
  bird: BirdConfig,
  rows: Array<Array<string>>,
  overallProbTooltip?: string
): void {
  if (rows.length === 1) {
    const twoColRows = rows.map((r) => {
      const cells = r.slice(1) as TableRow;
      cells._isOverall = true;
      return cells;
    });
    container.appendChild(createTable(['Prob.', 'EV'], twoColRows, { headerTooltips: [null, EV_TOOLTIP] }));
  } else {
    const firstColHeader = bird.computeMode === 'roll-dice-not-in-the-birdfeeder' ? 'Using' : 'Outcome';
    container.appendChild(createTable(
      [firstColHeader, 'Prob.', 'EV'],
      rows,
      { headerTooltips: [null, null, EV_TOOLTIP], overallProbTooltip }
    ));
  }
}

export function renderDetailContent(pageContent: HTMLElement, state: AppState) {
  const query = state.searchQuery.trim().toLowerCase();
  const visibleBirds = state.birds.filter((b) => b.name.toLowerCase().includes(query) || camelCaseDisplay(b.computeMode).toLowerCase().includes(query));

  visibleBirds.forEach((bird) => {
    const results = state.engine.compute(bird);
    const overallProbTooltip = bird.mode === 'multiple' ? OVERALL_PROB_TOOLTIP : undefined;

    const section = document.createElement('section');
    section.className = 'bird-section';
    pageContent.appendChild(section);

    const topBtn = document.createElement('a');
    topBtn.className = 'card-top-btn';
    topBtn.href = '#';
    topBtn.title = 'Back to top';
    topBtn.textContent = '↑';
    topBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    section.appendChild(topBtn);

    const title = document.createElement('h3');
    if (bird.wingsearchId) {
      const link = document.createElement('a');
      link.href = `https://navarog.github.io/wingsearch/card/${bird.wingsearchId}`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = bird.name;
      link.className = 'bird-name-link';
      title.appendChild(link);
    } else {
      title.textContent = bird.name;
    }
    section.appendChild(title);

    const modeLabel = document.createElement('div');
    modeLabel.className = 'bird-mode-badge';
    modeLabel.textContent = camelCaseDisplay(bird.computeMode);
    section.appendChild(modeLabel);

    const targetDetails = document.createElement('div');
    targetDetails.className = 'bird-key-details';
    targetDetails.textContent = buildTargetDetails(bird);
    section.appendChild(targetDetails);

    const keyDetails = document.createElement('div');
    keyDetails.className = 'bird-key-details';
    keyDetails.textContent = buildKeyDetails(bird);
    section.appendChild(keyDetails);

    const breakdownContainer = document.createElement('div');
    breakdownContainer.className = 'bird-breakdown';

    if (results.length > 0) {
      if (bird.iterateDice) {
        if (bird.mode === 'multiple') {
          results.forEach((result, index) => {
            const label = document.createElement('div');
            label.className = 'bird-breakdown-label';
            label.textContent = `When rolling ${result.diceCount} di${result.diceCount === 1 ? '' : 'c'}e:`;
            breakdownContainer.appendChild(label);
            renderTable(breakdownContainer, bird, buildRowsForResult(bird, result, index), overallProbTooltip);
          });
        } else {
          const rows = results.flatMap((result, index) => buildRowsForResult(bird, result, index));
          renderTable(breakdownContainer, bird, rows, overallProbTooltip);
        }
      } else if (bird.computeMode === 'unique-foods' || bird.computeMode === 'unique-faces') {
        results.forEach((result, index) => {
          if (result.diceType?.name) {
            const label = document.createElement('div');
            label.className = 'bird-breakdown-label';
            label.textContent = result.diceType.name;
            breakdownContainer.appendChild(label);
          }
          renderTable(breakdownContainer, bird, buildRowsForResult(bird, result, index), overallProbTooltip);
        });
      } else {
        const rows = results.flatMap((result, index) => buildRowsForResult(bird, result, index));
        renderTable(breakdownContainer, bird, rows, overallProbTooltip);
      }

      if (bird.crossSection && results.length > 0) {
        appendCrossSection(breakdownContainer, bird, results[0]);
      }
    }

    section.appendChild(breakdownContainer);

    if (bird.specialNote) {
      const specialNote = document.createElement('p');
      specialNote.className = 'bird-note';
      specialNote.textContent = bird.specialNote;
      section.appendChild(specialNote);
    }
  });
}
