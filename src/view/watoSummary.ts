import type { Dice } from '@/types';
import { formatFaceLabel } from '@/compute/watoHelper';
import type { WatoState } from '@/view/watoState';

/** One-line, human-readable restatement of the query shown above its odds. */
export function buildQuerySummary(state: WatoState, dice: Dice): string {
  const diceLabel = `${dice.name ?? state.diceKey} dice`;
  const countLabel = `${state.diceCount} di${state.diceCount === 1 ? 'e' : 'ce'}`;

  if (state.queryMode === 'exact-faces') {
    const parts = dice.faces
      .map((face, i) => (state.faceCounts[i] > 0 ? `${state.faceCounts[i]}× ${formatFaceLabel(face)}` : null))
      .filter((x): x is string => x !== null);

    if (state.anythingCount > 0) {
      parts.push(`${state.anythingCount}× anything`);
    }

    return `${diceLabel} • ${countLabel} • ${parts.length > 0 ? parts.join(', ') : 'No faces assigned'}`;
  }

  const condParts = state.conditions.map((c) => {
    const cmp = c.comparator === 'at_least' ? 'at least' : 'exactly';
    return `${cmp} ${c.count} ${c.food}`;
  });
  return `${diceLabel} • ${countLabel} • ${condParts.join(' AND ')}`;
}
