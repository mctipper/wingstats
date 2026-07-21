import type { IComputeEngine, BirdConfig, ComputeResult } from '@/types';
import { computeBird } from '@/compute/computeHelper';
import { baseGameDice } from '@/constants/dice';

export class ComputeEngine implements IComputeEngine {
  compute(bird: BirdConfig): ComputeResult[] {
    return computeBird(bird, baseGameDice);
  }
}

export default ComputeEngine;
