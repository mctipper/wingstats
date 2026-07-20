import type { BirdConfig, Dice, StrategyResult, TargetPredicate } from "@/types";
import { baseGameDice } from "@/constants/dice";


/**
 * Abstract base class for all concrete strategy implementations.
 * It enforces a contract that every child strategy must implement the calculation logic.
 */
export abstract class BaseStrategy {
  diceType: Dice = baseGameDice;

  setDice(diceType: Dice) {
    this.diceType = diceType;
  }

  /**
   * Calculates the strategy result based on the bird configuration.
   * Must be implemented by all derived classes.
   * @param bird The bird configuration containing details for this calculation.
   * @returns An array of StrategyResult objects, potentially one per roll or run (e.g., Match-X).
   */
  abstract calculate(bird: BirdConfig): StrategyResult[];

  /**
   * Helper method to create a predicate based on the target string.
   * This functionality was previously handled in StrategyCompute.
   */
  protected makePredicate(target: string): TargetPredicate {
    const targets = target.split(",").map((s) => s.trim());
    return (face) => targets.some((t) => face.foods.includes(t as any));
  }
}
