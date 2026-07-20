import type { BirdConfig, StrategyResult } from '@/types';
import { BaseStrategy } from '@/strategies';
import { ProbabilityHelper } from '@/compute/probability';

export class MatchXWithinYStrategy extends BaseStrategy {
    calculate(bird: BirdConfig): StrategyResult[] {
    const diceCount = bird.diceCount;
    const rolls = bird.rolls ?? 1;
    const goal = bird.matchTarget ?? 1;
    const pred = this.makePredicate(bird.target);
    const p = ProbabilityHelper.targetProbabilityPerFace(this.diceType, pred);

    const results: StrategyResult[] = [];
    let dist = new Array(goal + 1).fill(0);
    dist[0] = 1;

    for (let r = 1; r <= rolls; r++) {
      const next = new Array(goal + 1).fill(0);
      for (let s = 0; s <= goal; s++) {
        const probSoFar = dist[s];
        if (probSoFar === 0) continue;
        const currentDice = Math.max(0, diceCount - s);
        for (let k = 0; k <= currentDice; k++) {
          const pK = ProbabilityHelper.probExactly(k, currentDice, p);
          const newS = Math.min(goal, s + k);
          next[newS] += probSoFar * pK;
        }
      }
      dist = next;

      const successProb = dist[goal];
      const failureProb = 1 - successProb;

      const ev = dist.reduce((acc, p, s) => acc + p * s, 0);

      results.push({
        diceCount,
        diceType: this.diceType,
        distribution: [],
        failureProb,
        successProb,
        expectedValue: ev,
        rerollApplied: false,
        rerollProbability: 0,
        stepNumber: r,
      });
    }

    return results;
  }
}
