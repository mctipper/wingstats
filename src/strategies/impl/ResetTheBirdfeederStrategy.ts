import type { BirdConfig, StrategyResult } from '@/types';
import { RollAnyXDiceStrategy } from '@/strategies/impl/RollAnyXDiceStrategy';

/**
 * Handles strategies that involving resetting the birdfeeder state, which is
 * identical to rolling any X dice, but with a special case for 5 rolls.
 * If the bird has exactly 5 rolls, it will just steal the RollAnyXDiceStrategy logic.
 * Otherwise, it will return throw an error purposefully.
 */
export class ResetTheBirdfeederStrategy extends RollAnyXDiceStrategy {
    calculate(bird: BirdConfig): StrategyResult[] {
        if (bird.diceCount !== 5) {
            throw new Error(`ResetTheBirdfeederStrategy is only applicable for birds with exactly 5 rolls. Bird ${bird.name} has ${bird.rolls} rolls.`);
        }
        return super.calculate(bird);
    }
}
