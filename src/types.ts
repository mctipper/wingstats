// String Union Types
export type Food =
  | "seed"
  | "invertebrate"
  | "fish"
  | "fruit"
  | "rodent"
  | "nectar";

export type SingleMultiple = "single" | "multiple";

export type DiceRollStrategy =
  | 'Roll-Any-X-Dice'
  | 'Reset-the-Birdfeeder'
  | 'Roll-Dice-Outside-the-Birdfeeder'
  | 'Push-Your-Luck'
  | 'Match-X-Within-Y-Rolls'
  | 'Duplicated-Faces'
  | 'Match-Unique-Targets'
  | 'Unique-Foods';

// Data Entities
export type BirdConfig = {
  name: string;
  specialNote?: string;
  expansion: string;
  strategy: DiceRollStrategy;
  diceCount: number;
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
  displayEV?: boolean;
};

export type ResultBase = {
  failureProb: number;
  successProb: number;
  expectedValue: number;
};

export type StrategyResult = {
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
export interface IStrategyEngine {
  compute: (bird: BirdConfig) => StrategyResult[];
}

export interface AppState {
  birds: BirdConfig[];
  engine: IStrategyEngine;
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
