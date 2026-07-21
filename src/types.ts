// String Union Types
export type Food =
  | "seed"
  | "invertebrate"
  | "fish"
  | "fruit"
  | "rodent"
  | "nectar";

export type SingleMultiple = "single" | "multiple";

export type ComputeMode =
  | 'standard'
  | 'push-your-luck'
  | 'match-x-within-y'
  | 'unique-foods'
  | 'unique-faces';

// Data Entities
export type BirdConfig = {
  name: string;
  specialNote?: string;
  expansion: string;
  computeMode: ComputeMode;
  diceCount: number;
  iterateDice?: boolean;
  iterateRolls?: boolean;
  rolls: number;
  target: string;
  matchTarget?: number;
  oppositeTarget?: boolean;
  sumAcrossRolls?: boolean;
  withholdSuccess?: boolean;
  consecutiveSuccess?: boolean;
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

export interface AppState {
  birds: BirdConfig[];
  engine: IComputeEngine;
  searchQuery: string;
}

export interface RenderedBirdSummary {
  dice: string;
  ev: string;
  success: string;
};

export interface DiceFace {
  foods: Food[];
}

export interface Dice {
  faces: DiceFace[];
  name?: string;
}

// Helper types
export type TargetPredicate = (face: DiceFace) => boolean;
