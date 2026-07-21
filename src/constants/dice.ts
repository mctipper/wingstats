import type { Dice } from "@/types";

export const baseGameDice: Dice = {
  name: "Base",
  faces: [
    { foods: ["seed"] },
    { foods: ["slug"] },
    { foods: ["fish"] },
    { foods: ["cherry"] },
    { foods: ["rodent"] },
    { foods: ["seed", "slug"] },
  ],
};

export const oceaniaExpansionDice: Dice = {
  name: "Oceania",
  faces: [
    { foods: ["nectar", "seed"] },
    { foods: ["slug"] },
    { foods: ["fish"] },
    { foods: ["nectar", "cherry"] },
    { foods: ["rodent"] },
    { foods: ["seed", "slug"] },
  ],
};
