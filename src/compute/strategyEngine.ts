import StrategyCompute from '@/compute/strategyCompute';
import type { IStrategyEngine, BirdConfig, StrategyResult } from '@/types';

/**
 * StrategyEngine is a facade that orchestrates strategy computation that handles the computation of strategy results for any bird.
 */
export class StrategyEngine implements IStrategyEngine {
  private computeEngine: StrategyCompute;

  constructor() {
    this.computeEngine = new StrategyCompute();
  }

  /**
   * Compute strategy results for a given bird configuration. Dispatch to the compute engine.
   */
  compute(bird: BirdConfig): StrategyResult[] {
    return this.computeEngine.compute(bird);
  }
}

export default StrategyEngine;
