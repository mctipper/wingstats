import type { BirdConfig, StrategyResult, TargetPredicate } from '@/types';
import { BaseStrategy } from "@/strategies";
import { ProbabilityHelper } from '@/compute/probability';

export class RollAnyXDiceStrategy extends BaseStrategy {
  calculate(bird: BirdConfig): StrategyResult[] {
    const rolls = bird.rolls ?? 1;
    const pred = this.makePredicate(bird.target);

    if (bird.consecutiveSuccess && rolls > 1) {
      if (bird.mode === 'single') {
        const p = ProbabilityHelper.targetProbabilityPerFace(this.diceType, pred);
        const perFail = ProbabilityHelper.distributionCounts(bird.diceCount, p)[0];
        const perSuccess = 1 - perFail;

        let successProb: number;
        if (bird.oppositeTarget) {
          successProb = ProbabilityHelper.probExactly(0, rolls, perSuccess);
        } else {
          const goal = bird.matchTarget ?? 1;
          let sum = 0;
          for (let k = goal; k <= rolls; k++) sum += ProbabilityHelper.probExactly(k, rolls, perSuccess);
          successProb = sum;
        }

        const dist = new Array(rolls + 1).fill(0);
        for (let k = 0; k <= rolls; k++) dist[k] = ProbabilityHelper.probExactly(k, rolls, perSuccess);

        return [
          {
            diceCount: bird.diceCount,
            diceType: this.diceType,
            distribution: dist,
            failureProb: 1 - successProb,
            successProb,
            expectedValue: dist.reduce((s, p, i) => s + i * p, 0),
            rerollApplied: !!bird.reroll,
            rerollProbability: 0,
          },
        ];

      } else { // mode === 'multiple'
        const p = ProbabilityHelper.targetProbabilityPerFace(this.diceType, pred);
        const dist = ProbabilityHelper.cumulativeSuccessDistribution(
          bird.diceCount,
          rolls,
          p,
          false // no withholding because we are in 'multiple' mode here
        );

        let successProb: number;
        if (bird.oppositeTarget) {
          successProb = dist[0] ?? 0;
        } else {
          const goal = bird.matchTarget ?? 1;
          let sum = 0;
          for (let k = goal; k < dist.length; k++) sum += dist[k];
          successProb = sum;
        }

        const ev = dist.reduce((sum, prob, index) => sum + index * prob, 0);
        return [
          {
            diceCount: bird.diceCount,
            diceType: this.diceType,
            distribution: dist,
            failureProb: 1 - successProb,
            successProb,
            expectedValue: ev,
            rerollApplied: !!bird.reroll,
            rerollProbability: 0,
          },
        ];
      }
    }

    return [this.computeForDiceCount(bird.diceCount, pred, bird.mode, !!bird.reroll, !!bird.oppositeTarget)];
  }

  private computeForDiceCount(
    diceCount: number,
    predicate: TargetPredicate,
    mode: string,
    reroll: boolean,
    opposite = false
  ): StrategyResult {
    const p = ProbabilityHelper.targetProbabilityPerFace(this.diceType, predicate);
    const distTarget = ProbabilityHelper.distributionCounts(diceCount, p);
    const distUsed =
      opposite && mode === 'multiple' ? ProbabilityHelper.distributionCounts(diceCount, 1 - p) : distTarget;

    const failureRaw = distTarget[0];

    const faceProb = 1 / this.diceType.faces.length;
    const rerollFaceCount = opposite
      ? this.diceType.faces.filter((f) => predicate(f)).length
      : this.diceType.faces.filter((f) => !predicate(f)).length;
    const pReroll = rerollFaceCount * Math.pow(faceProb, diceCount);

    const kRerollInTarget = opposite ? diceCount : 0;
    const rerollFaceIsTarget = opposite;
    let kRerollInUsed: number;
    if (opposite && mode === 'multiple') {
      kRerollInUsed = rerollFaceIsTarget ? 0 : diceCount;
    } else {
      kRerollInUsed = kRerollInTarget;
    }

    const usedZeroRaw = distUsed[0];

    let expRaw = 0;
    for (let k = 0; k <= diceCount; k++) expRaw += k * (distUsed[k] || 0);

    let failureIntermediate = failureRaw;
    let usedZeroIntermediate = usedZeroRaw;
    let expectedValue = 0;

    if (reroll && pReroll > 0) {
      const rerollContribToZeroTarget = kRerollInTarget === 0 ? pReroll : 0;
      failureIntermediate = (failureRaw - rerollContribToZeroTarget) / (1 - pReroll);

      const rerollContribToUsedZero = kRerollInUsed === 0 ? pReroll : 0;
      usedZeroIntermediate = (usedZeroRaw - rerollContribToUsedZero) / (1 - pReroll);

      expectedValue = (expRaw - kRerollInUsed * pReroll) / (1 - pReroll);
    } else {
      failureIntermediate = failureRaw;
      usedZeroIntermediate = usedZeroRaw;
      expectedValue = expRaw;
    }

    let successFinal: number;
    if (mode === 'single') {
      successFinal = opposite ? failureIntermediate : 1 - failureIntermediate;
      expectedValue = successFinal;
    } else {
      successFinal = 1 - usedZeroIntermediate;
    }

    const failureFinal = 1 - successFinal;

    let distOut = distUsed;
    if (reroll && pReroll > 0) {
      // deep copy and modify the distribution array for conditioning
      const conditioned = distUsed.slice();
      conditioned[kRerollInUsed] = Math.max(0, conditioned[kRerollInUsed] - pReroll);
      const norm = 1 - pReroll;

      // normalise it so the non-zero entries to maintain sum of 1 (minus the missing probability)
      for (let i = 0; i < conditioned.length; i++) {
        conditioned[i] /= Math.max(1e-9, norm); // avoid division by zero near 1 bothers
      }
      distOut = conditioned;
    }

    return {
      diceCount,
      diceType: this.diceType,
      distribution: distOut,
      failureProb: failureFinal,
      successProb: successFinal,
      expectedValue,
      rerollApplied: reroll && pReroll > 0,
      rerollProbability: pReroll,
    };
  }
}
