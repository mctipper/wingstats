import type { BirdConfig, Dice, StrategyResult } from '@/types';
import { BaseStrategy } from "@/strategies";
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';

export class UniqueFoodsStrategy extends BaseStrategy {
  calculate(bird: BirdConfig): StrategyResult[] {
    const diceCount = bird.diceCount;
    const results: StrategyResult[] = [];
    const diceTypes = [baseGameDice, oceaniaExpansionDice];

    for (const die of diceTypes) {
      const dist = this.uniqueFoodsDistribution(die, diceCount);
      let exp = 0;
      for (let k = 0; k < dist.length; k++) exp += k * dist[k];
      results.push({
        diceCount,
        diceType: die,
        distribution: dist,
        failureProb: dist[0],
        successProb: 1 - dist[0],
        expectedValue: exp,
        rerollApplied: false,
        rerollProbability: 0,
      });
    }

    return results;
  }

  private uniqueFoodsDistribution(die: Dice, diceCount: number): number[] {
    const foodSet = new Set<string>();
    for (const f of die.faces) for (const food of f.foods) foodSet.add(food);
    const foods = Array.from(foodSet);
    const m = foods.length;
    const faceMasks: number[] = die.faces.map((f) => {
      let mask = 0;
      for (const food of f.foods) {
        const idx = foods.indexOf(food);
        if (idx >= 0) mask |= 1 << idx;
      }
      return mask;
    });

    const states = 1 << m;
    let dp = new Array(states).fill(0);
    dp[0] = 1;
    const faceProb = 1 / die.faces.length;

    for (let roll = 0; roll < diceCount; roll++) {
      const next = new Array(states).fill(0);
      for (let mask = 0; mask < states; mask++) {
        const baseProb = dp[mask];
        if (baseProb === 0) continue;
        for (const fm of faceMasks) {
          next[mask | fm] += baseProb * faceProb;
        }
      }
      dp = next;
    }

    const dist = new Array(m + 1).fill(0);
    for (let mask = 0; mask < states; mask++) {
      const pc = mask.toString(2).split('0').join('').length;
      dist[pc] += dp[mask];
    }

    return dist;
  }
}
