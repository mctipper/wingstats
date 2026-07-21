import type { BirdConfig, ComputeMode, Food, IComputeEngine, ComputeResult } from '@/types';
import { getBirdAnchorId, formatPercent } from '@/utils';
import { ProbabilityHelper } from '@/compute/probabilityHelper';

const EV_TOOLTIP = "The 'Expected Value' a player can statistically expect per activation, based on probability and the value of success";
const OVERALL_PROB_TOOLTIP = "The probability of any success outcome";

const COMPUTE_MODE_LABELS: Record<ComputeMode, string> = {
  'standard': 'Standard',
  'push-your-luck': 'Push Your Luck',
  'match-x-within-y': 'Match X Within Y',
  'unique-foods': 'Unique Foods',
  'unique-faces': 'Unique Faces',
};

function buildKeyDetails(bird: BirdConfig): string {
  const targets = bird.target.split(',').map((target) => (target.toUpperCase())).join(', ');
  const details: string[] = [];

  if (bird.computeMode !== 'unique-foods' && bird.computeMode !== 'unique-faces') details.push(`Target${bird.target.includes(',') ? 's' : ''}: ${targets}`);
  if (bird.computeMode === 'push-your-luck' || (bird.computeMode === 'standard' && !bird.iterateDice)) details.push(`Dice: ${bird.diceCount}`)
  if (bird.rolls && bird.rolls > 1) details.push(`Rolls: ${bird.rolls}`);
  if (bird.computeMode === 'match-x-within-y') details.push(`Match: ${bird.matchTarget}`);
  if (bird.sumAcrossRolls) details.push(`Sum Across Rolls`);
  if (bird.oppositeTarget) details.push('Opposite Target');
  if (bird.mode === 'multiple') details.push('Count Multiple Success');
  if (bird.reroll === true) details.push('Reroll permitted');

  return details.join(' • ');
}

function createTooltipBtn(tooltip: string, small = false): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '?';
  btn.title = tooltip;
  const size = small ? '14px' : '16px';
  const fontSize = small ? '9px' : '10px';
  btn.style.cssText = `background:#e0e0e0;border:none;border-radius:50%;width:${size};height:${size};font-size:${fontSize};font-weight:bold;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:#333;flex-shrink:0;`;
  btn.addEventListener('click', (e) => { e.stopPropagation(); alert(tooltip); });
  return btn;
}

function createTable(
  headers: string[],
  rows: Array<Array<string>>,
  options?: { headerTooltips?: (string | null)[]; overallProbTooltip?: string }
): HTMLTableElement {
  const table = document.createElement('table');
  table.style.width = '100%';
  table.style.borderCollapse = 'collapse';
  table.style.marginTop = '8px';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  headers.forEach((header, i) => {
    const tooltip = options?.headerTooltips?.[i] ?? null;
    const th = document.createElement('th');
    th.style.border = '1px solid #d1d5db';
    th.style.padding = '6px';
    th.style.textAlign = 'left';
    th.style.background = '#f3f4f6';
    th.style.width = `${100 / headers.length}%`;

    if (tooltip) {
      const wrapper = document.createElement('div');
      wrapper.style.cssText = 'display: flex; align-items: center; gap: 4px;';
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
  rows.forEach((rowValues, rowIndex) => {
    const row = document.createElement('tr');
    const isOverall = rowValues[0].toLowerCase().includes('overall');
    rowValues.forEach((value, colIndex) => {
      const cell = document.createElement(colIndex === 0 ? 'th' : 'td');
      cell.style.border = '1px solid #d1d5db';
      cell.style.padding = '6px';
      cell.style.width = `${100 / headers.length}%`;

      const isLastCol = colIndex === rowValues.length - 1;
      if (isOverall && isLastCol && options?.overallProbTooltip) {
        const wrapper = document.createElement('span');
        wrapper.style.cssText = 'display: inline-flex; align-items: center; gap: 4px;';
        const span = document.createElement('span');
        span.textContent = value;
        wrapper.appendChild(span);
        wrapper.appendChild(createTooltipBtn(options.overallProbTooltip, true));
        cell.appendChild(wrapper);
      } else {
        cell.textContent = value;
      }

      if (isOverall) {
        cell.style.fontStyle = 'italic';
        cell.style.fontWeight = 'bold';
        if (rowIndex > 1) row.style.borderTopStyle = 'double';
      }
      row.appendChild(cell);
    });
    tbody.appendChild(row);
  });
  table.appendChild(tbody);

  return table;
}

function buildCrossSectionTable(bird: BirdConfig, result: ComputeResult): HTMLTableElement {
  const targets = bird.target.split(',').map((item) => item.trim());
  const [firstTarget, secondTarget] = targets;
  const n = result.diceCount;
  const dp = ProbabilityHelper.computeJointDistribution(result.diceType, firstTarget as Food, secondTarget as Food, n, bird);

  const table = document.createElement('table');
  table.style.width = '100%';
  table.style.borderCollapse = 'collapse';
  table.style.marginTop = '10px';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  const headerCell = document.createElement('th');
  const firstTargetLabel = firstTarget.toUpperCase();
  const secondTargetLabel = secondTarget.toUpperCase();
  headerCell.innerHTML = `<strong>${firstTargetLabel}→</strong><br>↓ ${secondTargetLabel}`;
  headerCell.style.border = '1px solid #d1d5db';
  headerCell.style.padding = '6px';
  headRow.appendChild(headerCell);
  for (let count = 0; count <= n; count += 1) {
    const cell = document.createElement('th');
    cell.textContent = `${count} ${firstTargetLabel}`;
    cell.style.border = '1px solid #d1d5db';
    cell.style.padding = '6px';
    headRow.appendChild(cell);
  }
  const totalCell = document.createElement('th');
  totalCell.innerHTML = '<strong>Total</strong>';
  totalCell.style.border = '1px solid #d1d5db';
  totalCell.style.padding = '6px';
  headRow.appendChild(totalCell);
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  const colTotals = new Array(n + 1).fill(0);
  let grandTotal = 0;
  for (let rowIndex = 0; rowIndex <= n; rowIndex += 1) {
    for (let colIndex = 0; colIndex <= n; colIndex += 1) {
      if (rowIndex + colIndex > n) continue;
      colTotals[colIndex] += dp[colIndex][rowIndex] || 0;
      grandTotal += dp[colIndex][rowIndex] || 0;
    }
  }

  for (let rowIndex = 0; rowIndex <= n; rowIndex += 1) {
    const row = document.createElement('tr');
    const labelCell = document.createElement('th');
    labelCell.textContent = `${rowIndex} ${secondTarget.toUpperCase()}`;
    labelCell.style.border = '1px solid #d1d5db';
    labelCell.style.padding = '6px';
    row.appendChild(labelCell);

    let rowTotal = 0;
    for (let colIndex = 0; colIndex <= n; colIndex += 1) {
      const cell = document.createElement('td');
      if (rowIndex + colIndex > n) {
        cell.innerHTML = '&nbsp;';
      } else {
        const probability = dp[colIndex][rowIndex] || 0;
        rowTotal += probability;
        const isDiagonal = rowIndex + colIndex === n;
        cell.textContent = formatPercent(probability);
        if (isDiagonal) cell.style.border = '2px solid #b45309';
      }
      cell.style.border = '1px solid #d1d5db';
      cell.style.padding = '6px';
      row.appendChild(cell);
    }

    const rowTotalCell = document.createElement('td');
    rowTotalCell.innerHTML = `<strong>${formatPercent(rowTotal)}</strong>`;
    rowTotalCell.style.border = '1px solid #d1d5db';
    rowTotalCell.style.padding = '6px';
    row.appendChild(rowTotalCell);
    tbody.appendChild(row);
  }

  const footer = document.createElement('tr');
  const footerLabel = document.createElement('th');
  footerLabel.innerHTML = '<strong>Total</strong>';
  footerLabel.style.border = '1px solid #d1d5db';
  footerLabel.style.padding = '6px';
  footer.appendChild(footerLabel);
  for (let count = 0; count <= n; count += 1) {
    const cell = document.createElement('td');
    cell.innerHTML = `<strong>${formatPercent(colTotals[count])}</strong>`;
    cell.style.border = '1px solid #d1d5db';
    cell.style.padding = '6px';
    footer.appendChild(cell);
  }
  const grandTotalCell = document.createElement('td');
  grandTotalCell.innerHTML = `<strong>${formatPercent(grandTotal)}</strong>`;
  grandTotalCell.style.padding = '6px';
  footer.appendChild(grandTotalCell);
  tbody.appendChild(footer);
  table.appendChild(tbody);
  return table;
}

function buildRowsForResult(bird: BirdConfig, result: ComputeResult, index: number): Array<Array<string>> {
  const rows: Array<Array<string>> = [];

  switch (bird.computeMode) {
    case 'match-x-within-y': {
      const stepNumber = result.stepNumber ?? index + 1;
      rows.push([`After ${stepNumber} Roll${stepNumber === 1 ? '' : 's'}`, bird.forceDisplayEV ? result.expectedValue.toFixed(4) : '—', formatPercent(result.successProb)]);
      break;
    }
    case 'push-your-luck': {
      const stopAfter = result.stepNumber ?? index + 1;
      rows.push([`Stop after ${stopAfter} Roll${stopAfter === 1 ? '' : 's'}`, result.expectedValue.toFixed(4), formatPercent(result.successProb)]);
      break;
    }
    case 'unique-foods':
    case 'unique-faces': {
      if (result.distribution?.length) {
        for (let count = 1; count < result.distribution.length; count += 1) {
          const prob = result.distribution[count] || 0;
          if (!prob) continue;
          rows.push([`${count} unique`, '', formatPercent(prob)]);
        }
      }
      rows.push(['Overall', result.expectedValue.toFixed(4), formatPercent(result.successProb)]);
      break;
    }
    default: {
      if (bird.mode === 'single' && bird.iterateDice) {
        const ev = result.expectedValue || 0;
        const prob = result.successProb || 0;
        rows.push([`${result.diceCount} di${result.diceCount === 1 ? '' : 'c'}e`, ev.toFixed(4), formatPercent(prob)]);
      } else if (bird.mode === 'multiple' && result.distribution?.length > 0) {
        for (let count = 0; count < result.distribution.length; count += 1) {
          const prob = result.distribution[count] || 0;
          if (!prob) continue;
          rows.push([`${count} gain`, '', formatPercent(prob)]);
        }
        rows.push(['Overall', result.expectedValue.toFixed(4), formatPercent(result.successProb)]);
      } else {
        rows.push(['Overall', result.expectedValue.toFixed(4), formatPercent(result.successProb)]);
      }
    }
  }

  return rows;
}

function appendCrossSection(container: HTMLElement, bird: BirdConfig, result: ComputeResult): void {
  if (!bird.crossSection || !bird.target.includes(',') || bird.target.split(',').map((item) => item.trim()).length !== 2) {
    return;
  }

  const crossSectionDiv = document.createElement('div');
  crossSectionDiv.className = 'cross-section';
  const crossSectionTitle = document.createElement('div');
  crossSectionTitle.textContent = 'Cross-Section';
  crossSectionTitle.style.marginTop = '8px';
  crossSectionTitle.style.fontWeight = '600';
  crossSectionDiv.appendChild(crossSectionTitle);
  crossSectionDiv.appendChild(buildCrossSectionTable(bird, result));
  container.appendChild(crossSectionDiv);
}

export function renderDetailView(pageContent: HTMLElement, birds: BirdConfig[], engine: IComputeEngine, birdSlug?: string | null) {
  pageContent.innerHTML = '';

  const backLink = document.createElement('a');
  backLink.href = '#';
  backLink.textContent = '← Back to overview';
  backLink.style.display = 'inline-block';
  backLink.style.marginBottom = '16px';
  backLink.addEventListener('click', (e) => {
    e.preventDefault();
    window.location.hash = '';
  });
  pageContent.appendChild(backLink);

  const TABLE_HEADERS = ['Outcome', 'EV', 'Prob.'];
  const HEADER_TOOLTIPS: (string | null)[] = [null, EV_TOOLTIP, null];

  birds.forEach((bird) => {
    const results = engine.compute(bird);
    const overallProbTooltip = bird.mode === 'multiple' ? OVERALL_PROB_TOOLTIP : undefined;
    const tableOptions = { headerTooltips: HEADER_TOOLTIPS, overallProbTooltip };

    const section = document.createElement('section');
    section.id = getBirdAnchorId(bird.name);
    section.style.marginTop = '24px';
    section.style.padding = '18px';
    section.style.border = '1px solid #e5e7eb';
    section.style.borderRadius = '10px';
    section.style.background = '#f9fafb';
    pageContent.appendChild(section);

    const title = document.createElement('h3');
    title.textContent = `${bird.name} (${bird.expansion})`;
    title.style.marginTop = '0';
    title.style.marginBottom = '8px';
    section.appendChild(title);

    const modeLabel = document.createElement('div');
    modeLabel.textContent = COMPUTE_MODE_LABELS[bird.computeMode];
    modeLabel.style.cssText = 'display: inline-block; background: #dbeafe; color: #1d4ed8; padding: 2px 10px; border-radius: 12px; font-size: 0.85em; font-weight: 600; margin-bottom: 10px;';
    section.appendChild(modeLabel);

    if (bird.specialNote) {
      const specialNote = document.createElement('p');
      specialNote.textContent = bird.specialNote;
      specialNote.style.fontSize = '0.95em';
      specialNote.style.color = '#4b5563';
      specialNote.style.marginBottom = '12px';
      section.appendChild(specialNote);
    }

    const keyDetails = document.createElement('div');
    keyDetails.textContent = buildKeyDetails(bird);
    keyDetails.style.fontSize = '0.95em';
    keyDetails.style.color = '#4b5563';
    keyDetails.style.marginBottom = '12px';
    section.appendChild(keyDetails);

    const breakdownContainer = document.createElement('div');
    breakdownContainer.style.display = 'grid';
    breakdownContainer.style.gap = '10px';

    if (results.length > 0) {
      if (bird.iterateDice) {
        if (bird.mode === 'multiple') {
          results.forEach((result, index) => {
            const label = document.createElement('div');
            label.textContent = `When rolling ${result.diceCount} di${result.diceCount === 1 ? '' : 'c'}e:`;
            label.style.fontWeight = '600';
            label.style.marginTop = '8px';
            breakdownContainer.appendChild(label);
            breakdownContainer.appendChild(createTable(TABLE_HEADERS, buildRowsForResult(bird, result, index), tableOptions));
          });
        } else {
          const rows = results.flatMap((result, index) => buildRowsForResult(bird, result, index));
          breakdownContainer.appendChild(createTable(TABLE_HEADERS, rows, tableOptions));
        }
      } else if (bird.computeMode === 'unique-foods' || bird.computeMode === 'unique-faces') {
        results.forEach((result, index) => {
          if (result.diceType?.name) {
            const label = document.createElement('div');
            label.textContent = result.diceType.name;
            label.style.fontWeight = '600';
            label.style.marginTop = '8px';
            breakdownContainer.appendChild(label);
          }
          breakdownContainer.appendChild(createTable(TABLE_HEADERS, buildRowsForResult(bird, result, index), tableOptions));
        });
      } else {
        const rows = results.flatMap((result, index) => buildRowsForResult(bird, result, index));
        breakdownContainer.appendChild(createTable(TABLE_HEADERS, rows, tableOptions));
      }

      if (bird.crossSection && results.length > 0) {
        appendCrossSection(breakdownContainer, bird, results[0]);
      }
    }

    section.appendChild(breakdownContainer);
  });

  if (birdSlug) {
    const target = pageContent.querySelector(`#${birdSlug}`) as HTMLElement | null;
    if (target) {
      requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }
}
