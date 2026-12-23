import type { BirdConfig, ComputeResult, TableRow } from '@/types';
import { formatPercent } from '@/utils';

/** Flags a row as the headline outcome. Mutates and returns the array it is given. */
function markOverall(row: string[]): TableRow {
  const r = row as TableRow;
  r._isOverall = true;
  return r;
}

/** Turns one compute result into `[label, probability, EV]` rows, laid out per compute mode. */
export function buildRowsForResult(bird: BirdConfig, result: ComputeResult, index: number): Array<Array<string>> {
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
