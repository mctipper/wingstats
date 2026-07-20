import type { BirdConfig, StrategyResult } from "@/types";
import { BaseStrategy } from "@/strategies";
import { ProbabilityHelper } from "@/compute/probability";

export class PushYourLuckStrategy extends BaseStrategy {
  calculate(bird: BirdConfig): StrategyResult[] {
    const rolls = bird.rolls ?? 1;
    const pred = this.makePredicate(bird.target);
    const pFailPerRoll = ProbabilityHelper.distributionCounts(
      bird.diceCount,
      ProbabilityHelper.targetProbabilityPerFace(this.diceType, pred),
    )[0];
    const pSuccessPerRoll = 1 - pFailPerRoll;
    const arr: StrategyResult[] = [];

    for (let t = 1; t <= rolls; t++) {
      const probAllSuccess = Math.pow(pSuccessPerRoll, t);
      const ev = t * probAllSuccess;
      arr.push({
        diceCount: bird.diceCount,
        diceType: this.diceType,
        distribution: [],
        failureProb: 1 - probAllSuccess,
        successProb: probAllSuccess,
        expectedValue: ev,
        rerollApplied: false,
        rerollProbability: 0,
        stepNumber: t,
      });
    }

    return arr;
  }
}
