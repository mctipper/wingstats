// String Union Types
export type Food =
  | "seed"
  | "slug"
  | "fish"
  | "cherry"
  | "rodent"
  | "nectar";

export type SingleMultiple = "single" | "multiple";

export type ComputeMode =
  | 'reset-the-birdfeeder'
  | 'roll-dice-not-in-the-birdfeeder'
  | 'roll-any-x-dice'
  | 'push-your-luck'
  | 'match-x-within-y'
  | 'unique-foods'
  | 'unique-faces';

// Data Entities
export type BirdConfig = {
  name: string;
  wingsearchId: number;
  specialNote?: string;
  expansion: string;
  computeMode: ComputeMode;
  diceCount: number;
  iterateDice?: boolean;
  iterateRolls?: boolean;
  rolls: number;
  target: string;
  /**
   * The hits needed for success. With `sumAcrossRolls` it is instead the maximum
   * score to calculate up to (dice x rolls), not a threshold.
   */
  matchTarget?: number;
  oppositeTarget?: boolean;
  sumAcrossRolls?: boolean;
  withholdSuccess?: boolean;
  reroll?: boolean;
  mode: SingleMultiple;
  crossSection?: boolean;
  forceDisplayEV?: boolean;
};

export type ResultBase = {
  failureProb: number;
  successProb: number;
  expectedValue: number;
};

export type ComputeResult = {
  diceCount: number;
  diceType: Dice;
  distribution: number[];
  failureProb: number;
  successProb: number;
  expectedValue: number;
  rerollApplied?: boolean;
  rerollProbability?: number;
  stepNumber?: number;
};

// Interfaces
export interface IComputeEngine {
  compute: (bird: BirdConfig) => ComputeResult[];
}

export type AppRoute = 'wingstats' | 'wato' | 'byo';

export interface AppState {
  birds: BirdConfig[];
  engine: IComputeEngine;
  searchQuery: string;
  route: AppRoute;
}

export interface DiceFace {
  foods: Food[];
}

export interface Dice {
  faces: DiceFace[];
  name?: string;
}

// Helper types
export type TargetPredicate = (face: DiceFace) => boolean;

export type TableRow = string[] & { _isOverall?: boolean };
