import type { BirdConfig, DiceRollStrategy, Food, IStrategyEngine, StrategyResult } from '@/types';
import { strategyDescriptions } from '@/constants/strategyDescriptions';
import { getBirdAnchorId, formatPercent } from '@/utils';
import { ProbabilityHelper } from '@/compute/probability';


function buildKeyDetails(bird: BirdConfig): string {
  const targets = bird.target.split(',').map((target) => (target.toUpperCase())).join(', ');
  const details: string[] = [];

  if (bird.strategy !== 'Unique-Foods') details.push(`Target${bird.target.includes(',') ? 's' : ''}: ${targets}`);
  if (['Push-Your-Luck', 'Roll-Any-X-Dice'].includes(bird.strategy)) details.push(`Dice: ${bird.diceCount}`)
  if (bird.rolls && bird.rolls > 1) details.push(`Rolls: ${bird.rolls}`);
  if (bird.strategy === 'Match-X-Within-Y-Rolls') details.push(`Match: ${bird.matchTarget}`);
  if (bird.sumAcrossRolls) details.push(`Sum Across Rolls`);
  if (bird.oppositeTarget) details.push('Opposite Target');
  if (bird.mode === 'multiple') details.push('Count Multiple Success');

  return details.join(' • ');
}

function createTable(headers: string[], rows: Array<Array<string>>, italicizeLastRow = false): HTMLTableElement {
  const table = document.createElement('table');
  table.style.width = '100%';
  table.style.borderCollapse = 'collapse';
  table.style.marginTop = '8px';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  headers.forEach((header) => {
    const th = document.createElement('th');
    th.textContent = header;
    th.style.border = '1px solid #d1d5db';
    th.style.padding = '6px';
    th.style.textAlign = 'left';
    th.style.background = '#f3f4f6';
    th.style.width = `${100 / headers.length}%`;
    headRow.appendChild(th);
  });
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  rows.forEach((rowValues, rowIndex) => {
    const row = document.createElement('tr');
    rowValues.forEach((value, columnIndex) => {
      const cell = document.createElement(columnIndex === 0 ? 'th' : 'td');
      cell.textContent = value;
      cell.style.border = '1px solid #d1d5db';
      cell.style.padding = '6px';
      cell.style.width = `${100 / headers.length}%`;
      if (italicizeLastRow && rowIndex === rows.length - 1) {
        cell.style.fontStyle = 'italic';
      } else if (rowIndex === rows.length - 1 && rowValues[0].toLowerCase().includes('overall')) {
        cell.style.fontStyle = 'italic';
      }
      row.appendChild(cell);
    });
    tbody.appendChild(row);
  });
  table.appendChild(tbody);

  return table;
}

function buildCrossSectionTable(bird: BirdConfig, result: StrategyResult): HTMLTableElement {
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
  // header row is the 'first target'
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

  // header column is the 'second target'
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

    const totalCell = document.createElement('td');
    totalCell.innerHTML = `<strong>${formatPercent(rowTotal)}</strong>`;
    totalCell.style.border = '1px solid #d1d5db';
    totalCell.style.padding = '6px';
    row.appendChild(totalCell);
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

function buildRowsForResult(bird: BirdConfig, result: StrategyResult, index: number): Array<Array<string>> {
  const rows: Array<Array<string>> = [];

  switch (bird.strategy) {
    case 'Match-X-Within-Y-Rolls': {
      const stepNumber = result.stepNumber ?? index + 1;
      rows.push([`After ${stepNumber} Roll${stepNumber === 1 ? '' : 's'}`, bird.displayEV ? result.expectedValue.toFixed(4) : '—', formatPercent(result.successProb)]);
      break;
    }
    case 'Push-Your-Luck': {
      const stopAfter = result.stepNumber ?? index + 1;
      rows.push([`Stop after ${stopAfter} ${stopAfter === 1 ? 'roll' : 'rolls'}`, result.expectedValue.toFixed(4), formatPercent(result.successProb)]);
      break;
    }
    case 'Unique-Foods': {
      if (result.distribution?.length) {
        for (let count = 1; count < result.distribution.length; count += 1) {
          const prob = result.distribution[count] || 0;
          if (!prob) continue;
          rows.push([`${count} unique`, '', formatPercent(prob)]);
        }
      }
      const label = result.diceType?.name ?? `Option ${index + 1}`;
      rows.push([label, result.expectedValue.toFixed(4), formatPercent(result.successProb)]);
      break;
    }
    default: {
      if (bird.mode === 'single' && bird.strategy === 'Roll-Dice-Outside-the-Birdfeeder') {
        const ev = result.expectedValue || 0;
        const prob = result.successProb || 0;
        rows.push([`${result.diceCount} di${result.diceCount === 1 ? '': 'c'}e`, ev.toFixed(4), formatPercent(prob)]);
      }
      else if (bird.mode === 'multiple' && result.distribution?.length > 0) {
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

function appendCrossSection(container: HTMLElement, bird: BirdConfig, result: StrategyResult): void {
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

function appendBreakdown(container: HTMLElement, bird: BirdConfig, result: StrategyResult, index: number): void {
  const panel = document.createElement('div');
  panel.style.marginTop = '12px';
  panel.style.padding = '12px';
  panel.style.border = '1px solid #e5e7eb';
  panel.style.borderRadius = '8px';
  panel.style.background = '#ffffff';

  const title = document.createElement('div');
  title.style.fontWeight = '700';
  title.style.marginBottom = '8px';

  const rows = buildRowsForResult(bird, result, index);
  const headers = ['Outcome', 'EV', 'Prob.'];

  panel.appendChild(title);
  if (rows.length) {
    const shouldItalicizeLastRow = bird.strategy === 'Unique-Foods';
    panel.appendChild(createTable(headers, rows, shouldItalicizeLastRow));
  }

  if (bird.crossSection && bird.target.includes(',') && bird.target.split(',').map((item) => item.trim()).length === 2) {
    appendCrossSection(panel, bird, result);
  }

  container.appendChild(panel);
}

export function renderStrategyView(pageContent: HTMLElement, birds: BirdConfig[], engine: IStrategyEngine, strategy: DiceRollStrategy, birdSlug?: string | null) {
  pageContent.innerHTML = '';

  const heading = document.createElement('h2');
  heading.textContent = strategy;
  pageContent.appendChild(heading);

  const description = document.createElement('p');
  description.textContent = strategyDescriptions[strategy];
  pageContent.appendChild(description);

  const backLink = document.createElement('a');
  backLink.href = '#';
  backLink.textContent = 'Back to overview';
  backLink.addEventListener('click', (event) => {
    event.preventDefault();
    window.location.hash = '';
  });
  pageContent.appendChild(backLink);

  const matchingBirds = birds.filter((bird) => bird.strategy === strategy);
  if (!matchingBirds.length) {
    const emptyState = document.createElement('p');
    emptyState.textContent = `No birds were found for ${strategy}.`;
    pageContent.appendChild(emptyState);
    return;
  }

  matchingBirds.forEach((bird) => {
    const results = engine.compute(bird);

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

    const specialNote = document.createElement('p');
    specialNote.textContent = bird.specialNote ?? '';
    specialNote.style.fontSize = '0.95em';
    specialNote.style.color = '#4b5563';
    specialNote.style.marginBottom = '12px';
    section.appendChild(specialNote);

    const keyDetails = document.createElement('div');
    keyDetails.textContent = buildKeyDetails(bird);
    keyDetails.style.fontSize = '0.95em';
    keyDetails.style.color = '#4b5563';
    keyDetails.style.marginBottom = '12px';
    section.appendChild(keyDetails);

    const breakdownContainer = document.createElement('div');
    breakdownContainer.style.display = 'grid';
    breakdownContainer.style.gap = '10px';

    const shouldShowBreakdown = bird.strategy === 'Roll-Any-X-Dice'
      || bird.strategy === 'Reset-the-Birdfeeder'
      || bird.strategy === 'Match-X-Within-Y-Rolls'
      || bird.strategy === 'Push-Your-Luck'
      || bird.mode === 'multiple'
      || results.length > 1
      || bird.strategy === 'Roll-Dice-Outside-the-Birdfeeder';
    if (shouldShowBreakdown) {
      if (bird.strategy === 'Roll-Dice-Outside-the-Birdfeeder') {
        if (bird.mode === 'multiple') {
          results.forEach((result, index) => {
            const rows = buildRowsForResult(bird, result, index);
            const labelText = document.createElement('div');
            labelText.textContent = `When ${result.diceCount} di${result.diceCount === 1 ? '' : 'c'}e outside the birdfeeder:`;
            labelText.style.fontWeight = '600';
            labelText.style.marginTop = '8px';
            breakdownContainer.appendChild(labelText);
            breakdownContainer.appendChild(createTable(['Outcome', 'EV', 'Prob.'], rows, false));
          });
        } else {
          const rows = results.flatMap((result, index) => buildRowsForResult(bird, result, index));
          breakdownContainer.appendChild(createTable(['Outcome', 'EV', 'Prob.'], rows, false));
        }
      } else if (bird.strategy === 'Match-X-Within-Y-Rolls' || bird.strategy === 'Push-Your-Luck') {
        const rows = results.flatMap((result, index) => buildRowsForResult(bird, result, index));
        const table = createTable(['Outcome', 'EV', 'Prob.'], rows);
        breakdownContainer.appendChild(table);
      } else if (bird.strategy === 'Roll-Any-X-Dice' || bird.strategy === 'Reset-the-Birdfeeder') {
        const rows = results.flatMap((result, index) => buildRowsForResult(bird, result, index));
        const table = createTable(['Outcome', 'EV', 'Prob.'], rows);
        breakdownContainer.appendChild(table);
      } else {
        results.forEach((result, index) => appendBreakdown(breakdownContainer, bird, result, index));
      }
    }

    if (bird.crossSection && results.length > 0) {
      appendCrossSection(breakdownContainer, bird, results[0]);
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
