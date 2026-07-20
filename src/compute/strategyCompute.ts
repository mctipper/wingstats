import type { BirdConfig, DiceRollStrategy, StrategyResult, TargetPredicate } from '@/types';
import { ProbabilityHelper } from '@/compute/probability';
import { BaseStrategy,
  ResetTheBirdfeederStrategy,
  RollAnyXDiceStrategy,
  RollDiceOutsideTheBirdfeederStrategy,
  PushYourLuckStrategy,
  UniqueFoodsStrategy,
  MatchXWithinYStrategy,
} from '@/strategies';

export class StrategyCompute {
  private strategies: Map<DiceRollStrategy, BaseStrategy>;

  constructor() {
    this.strategies = new Map<DiceRollStrategy, BaseStrategy>([
      ['Roll-Any-X-Dice', new RollAnyXDiceStrategy()],
      ['Reset-the-Birdfeeder', new ResetTheBirdfeederStrategy()],
      ['Roll-Dice-Outside-the-Birdfeeder', new RollDiceOutsideTheBirdfeederStrategy()],
      ['Push-Your-Luck', new PushYourLuckStrategy()],
      ['Unique-Foods', new UniqueFoodsStrategy()],
      ['Match-X-Within-Y-Rolls', new MatchXWithinYStrategy()],
    ]);
  }

  compute(bird: BirdConfig): StrategyResult[] {
    const strategy: DiceRollStrategy = this.strategies.get(bird.strategy);
    if (!strategy) {
      throw new Error(`Unhandled strategy: ${bird.strategy}`);
    }
    return strategy.calculate(bird);
  }

  makePredicate(target: string): TargetPredicate {
    const targets = target.split(',').map((s) => s.trim());
    return (face) => targets.some((t) => face.foods.includes(t as any));
  }

  probability(): typeof ProbabilityHelper {
    return ProbabilityHelper;
  }
}

export default StrategyCompute;
