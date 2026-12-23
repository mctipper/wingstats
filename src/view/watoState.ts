import type { FoodCondition } from '@/compute/watoHelper';

export type WatoMode = 'exact-faces' | 'food-conditions';

/** Form state for the WATO page. */
export interface WatoState {
  diceKey: 'base' | 'oceania';
  diceCount: number;
  queryMode: WatoMode;
  faceCounts: number[];
  anythingCount: number;
  conditions: FoodCondition[];
}
