import type { BirdConfig, StrategyResult, TargetPredicate } from '@/types';
import { BaseStrategy } from "@/strategies";
import { ProbabilityHelper } from '@/compute/probability';

export class RollDiceOutsideTheBirdfeederStrategy extends BaseStrategy {
  calculate(bird: BirdConfig): StrategyResult[] {
    const arr: StrategyResult[] = [];
    let result: StrategyResult;

    const pred = this.makePredicate(bird.target);

    for (let d = 1; d <= bird.diceCount; d++) {
      const rolls = bird.rolls ?? 1;
      const p = ProbabilityHelper.targetProbabilityPerFace(this.diceType, pred);

      if (bird.consecutiveSuccess && rolls > 1) {
        if (bird.mode === 'single') {
          const dist = new Array(rolls + 1).fill(0);
          for (let k = 0; k <= rolls; k++) dist[k] = Math.pow(1 - p, k) * Math.pow(p, rolls - k);
          const goal = bird.matchTarget ?? 1;
          let successProb = 0;
          if (bird.oppositeTarget) {
            successProb = dist[0] ?? 0;
          } else {
            for (let k = goal; k <= rolls; k++) successProb += dist[k];
          }
          const expectedValue = dist.reduce((s, p, i) => s + i * p, 0);

          result = {
            diceCount: d,
            diceType: this.diceType,
            distribution: dist,
            failureProb: 1 - successProb,
            successProb,
            expectedValue,
            rerollApplied: !!bird.reroll,
            rerollProbability: 0,
          };
        } else { // multiple mode
          const dist = ProbabilityHelper.cumulativeSuccessDistribution(d, rolls, p, false);
          let successProb = 0;
          if (bird.oppositeTarget) {
            successProb = dist[0] ?? 0;
          } else {
            const goal = bird.matchTarget ?? 1;
            for (let k = goal; k < dist.length; k++) successProb += dist[k];
          }
          const expectedValue = dist.reduce((s, p, i) => s + i * p, 0);

          result = {
            diceCount: d,
            diceType: this.diceType,
            distribution: dist,
            failureProb: 1 - successProb,
            successProb,
            expectedValue: expectedValue,
            rerollApplied: !!bird.reroll,
            rerollProbability: 0,
          };
        }
      } else if (bird.sumAcrossRolls && rolls > 1) {
        const dist = ProbabilityHelper.cumulativeSuccessDistribution(d, rolls, p, !!bird.withholdSuccess);
        let successProb = 0;
        if (bird.oppositeTarget) {
          successProb = dist[0] ?? 0;
        } else {
          for (let k = 1; k < dist.length; k++) successProb += dist[k];
        }
        const expectedValue = dist.reduce((s, p, i) => s + i * p, 0);

        result = {
          diceCount: d,
          diceType: this.diceType,
          distribution: dist,
          failureProb: 1 - successProb,
          successProb,
          expectedValue: expectedValue,
          rerollApplied: !!bird.reroll,
          rerollProbability: 0,
        };

      } else {
        result = this.computeForDiceCount(d, pred, bird.mode, !!bird.reroll, !!bird.oppositeTarget);
      }
      arr.push(result);
    }
    return arr;
  }

  private computeForDiceCount(
    diceCount: number,
    predicate: TargetPredicate,
    mode: string,
    reroll: boolean,
    opposite = false
  ): StrategyResult {
    const distTarget = ProbabilityHelper.distributionCounts(diceCount, ProbabilityHelper.targetProbabilityPerFace(this.diceType, predicate));
    const distUsed = opposite && mode === 'multiple' ? ProbabilityHelper.distributionCounts(diceCount, 1 - ProbabilityHelper.targetProbabilityPerFace(this.diceType, predicate)) : distTarget;
    const successProb = opposite ? distTarget[0] : 1 - distTarget[0];
    const failureProb = 1 - successProb;
    const expectedValue = distUsed.reduce((sum, prob, index) => sum + index * prob, 0);

    return {
      diceCount,
      diceType: this.diceType,
      distribution: distUsed,
      failureProb,
      successProb,
      expectedValue,
      rerollApplied: reroll,
      rerollProbability: 0,
    };
  }
}
