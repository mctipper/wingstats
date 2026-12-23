import type { BirdConfig, Dice, DiceFace, Food, TargetPredicate } from '@/types';

export class ProbabilityHelper {
  static makePredicate(target: string): TargetPredicate {
    const targets = target.split(',').map((s) => s.trim());
    return (face) => targets.some((t) => face.foods.includes(t as any));
  }

  static targetProbabilityPerFace(die: Dice, predicate: TargetPredicate): number {
    const matches = die.faces.filter((f) => this.faceMatches(f, predicate)).length;
    return matches / die.faces.length;
  }

  static probExactly(k: number, n: number, p: number): number {
    if (k < 0 || k > n) return 0;
    let coeff = 1;
    for (let i = 1; i <= k; i++) {
      coeff = (coeff * (n - (k - i))) / i;
    }
    return coeff * Math.pow(p, k) * Math.pow(1 - p, n - k);
  }

  static distributionCounts(n: number, p: number): number[] {
    const dist: number[] = [];
    for (let k = 0; k <= n; k++) dist.push(this.probExactly(k, n, p));
    return dist;
  }

  /**
   * Hit distribution for one roll after the reroll rule. `rerollMass` is the
   * chance of the pool showing one identical uncounted face; such a roll scores
   * no hits and is replaced, so the rest is conditioned on it not happening.
   */
  static rerolledDistribution(n: number, p: number, rerollMass: number): number[] {
    const dist = this.distributionCounts(n, p);
    if (rerollMass <= 0 || rerollMass >= 1) return dist;
    dist[0] = Math.max(0, dist[0] - rerollMass);
    return dist.map((prob) => prob / (1 - rerollMass));
  }

  /**
   * Distribution of total hits over several rolls. `rerollMass` applies only to
   * rolls of the full pool: once hits are withheld the reroll rule cannot fire.
   */
  static cumulativeSuccessDistribution(
    diceCount: number,
    rolls: number,
    p: number,
    withhold: boolean,
    rerollMass = 0
  ): number[] {
    if (rolls <= 0) return [1];
    if (withhold) {
      const max = diceCount;
      let dist = new Array(max + 1).fill(0);
      dist[0] = 1;
      for (let r = 0; r < rolls; r++) {
        const next = new Array(max + 1).fill(0);
        for (let s = 0; s <= max; s++) {
          const probSoFar = dist[s];
          if (probSoFar === 0) continue;
          const currentDice = Math.max(0, diceCount - s);
          const pool = this.rerolledDistribution(currentDice, p, currentDice === diceCount ? rerollMass : 0);
          for (let k = 0; k <= currentDice; k++) {
            const pK = pool[k];
            const newS = Math.min(max, s + k);
            next[newS] += probSoFar * pK;
          }
        }
        dist = next;
      }
      return dist;
    }

    const per = this.rerolledDistribution(diceCount, p, rerollMass);
    let dist = new Array(1).fill(1);
    for (let r = 0; r < rolls; r++) {
      const next = new Array(dist.length + per.length - 1).fill(0);
      for (let i = 0; i < dist.length; i++) {
        if (dist[i] === 0) continue;
        for (let j = 0; j < per.length; j++) {
          next[i + j] += dist[i] * per[j];
        }
      }
      dist = next;
    }
    return dist;
  }

  private static faceMatches(face: DiceFace, predicate: TargetPredicate): boolean {
    return predicate(face);
  }

  static computeJointDistribution(
    dice: Dice,
    first: Food,
    second: Food,
    n: number,
    bird: BirdConfig
  ): number[][] {
    // special case where have two targets, but want to build a joint distribution between them
    const faceCats = dice.faces.map((f) => {
      const has1 = f.foods.includes(first) ? 1 : 0;
      const has2 = f.foods.includes(second) ? 1 : 0;
      return (has1 ? 1 : 0) | (has2 ? 2 : 0);
    });

    const catProbs = [0, 0, 0, 0];
    const faceProb = 1 / dice.faces.length;
    for (const c of faceCats) catProbs[c] += faceProb;

    // dp the joint distributio
    const dp: number[][] = [];
    for (let i = 0; i <= n; i++) {
      dp[i] = new Array(n + 1).fill(0);
    }
    dp[0][0] = 1;

    for (let roll = 0; roll < n; roll++) {
      const next: number[][] = [];
      for (let i = 0; i <= n; i++) next[i] = new Array(n + 1).fill(0);

      for (let a = 0; a <= roll; a++) {
        for (let b = 0; b <= roll; b++) {
          const prob = dp[a][b];
          if (!prob) continue;

          next[a][b] += prob * catProbs[0]; // neither
          next[a + 1][b] += prob * catProbs[1]; // first only
          next[a][b + 1] += prob * catProbs[2]; // second only
          next[a + 1][b + 1] += prob * catProbs[3]; // both
        }
      }

      for (let i = 0; i <= n; i++) dp[i] = next[i];
    }

    // apply reroll conditioning if active
    if (bird.reroll) {
      this.applyRerollConditioning(dice, dp, n, first, second, bird);
    }

    return dp;
  }

  private static applyRerollConditioning(
    dice: Dice,
    dp: number[][],
    n: number,
    first: Food,
    second: Food,
    bird: BirdConfig
  ): void {
    // dynmically determine which faces trigger reroll
    const faceMatches = dice.faces.map((f) => {
      return f.foods.some((ff) => [first, second].includes(ff));
    });

    const rerollFaces = faceMatches
      .map((m, i) => ({ m, i }))
      .filter((x) => (bird.oppositeTarget ? x.m : !x.m));

    if (rerollFaces.length === 0) return;

    const faceProb = 1 / dice.faces.length;
    const pPerFace = Math.pow(faceProb, n);

    // substract reroll mass from appropriate bins (ie. remove them from failure outcomes)
    for (const rf of rerollFaces) {
      const f = dice.faces[rf.i];
      const has1 = f.foods.includes(first as any) ? 1 : 0;
      const has2 = f.foods.includes(second as any) ? 1 : 0;
      const a = has1 ? n : 0;
      const b = has2 ? n : 0;
      dp[a][b] = Math.max(0, (dp[a][b] || 0) - pPerFace);
    }

    // renormalise the distribution to account for reroll mass
    const totalRerollProb = rerollFaces.length * pPerFace;
    if (totalRerollProb < 1) {
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= n; j++) {
          dp[i][j] = dp[i][j] / (1 - totalRerollProb);
        }
      }
    }
  }
}

export const targetProbabilityPerFace = ProbabilityHelper.targetProbabilityPerFace;
export const probExactly = ProbabilityHelper.probExactly;
export const distributionCounts = ProbabilityHelper.distributionCounts;
export const cumulativeSuccessDistribution = ProbabilityHelper.cumulativeSuccessDistribution;
export const computeJointDistribution = ProbabilityHelper.computeJointDistribution;
