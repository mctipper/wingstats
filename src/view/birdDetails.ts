import type { BirdConfig } from '@/types';

/** Describes the foods a power hunts for; unique-count powers have no target, so yield ''. */
export function buildTargetDetails(bird: BirdConfig): string {
  const targets = bird.target.split(',').map((target) => (target.toUpperCase())).join(', ');
  if (bird.computeMode !== 'unique-foods' && bird.computeMode !== 'unique-faces') {
    return `Target${bird.target.includes(',') ? 's' : ''}: ${targets}`;
  }
  return '';
}

/** Summarises the dice, roll and modifier settings that change how a card's figures are read. */
export function buildKeyDetails(bird: BirdConfig): string {
  const details: string[] = [];

  if (bird.computeMode === 'push-your-luck' || (bird.computeMode === 'roll-any-x-dice' && !bird.iterateDice)) details.push(`Dice: ${bird.diceCount}`);
  if (bird.computeMode === 'match-x-within-y') details.push(`Match: ${bird.matchTarget}`);
  if (bird.rolls && bird.rolls > 1) details.push(`Rolls: ${bird.rolls}`);
  if (bird.sumAcrossRolls) details.push(`Sum Across Rolls`);
  if (bird.oppositeTarget) details.push('Targeting Opposite');

  return details.join(' • ');
}
