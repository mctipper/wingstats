import type { BirdConfig } from "@/types";
import birdsData from "@/data/birds.json";

export async function loadBirds(): Promise<BirdConfig[]> {
  // cast to BirdConfig[] to ensure type safety
  return birdsData as BirdConfig[];
}
