import type { Dice } from "@/types";

export const baseGameDice: Dice = {
  name: "Base",
  faces: [
    { foods: ["seed"] },
    { foods: ["invertebrate"] },
    { foods: ["fish"] },
    { foods: ["fruit"] },
    { foods: ["rodent"] },
    { foods: ["seed", "invertebrate"] },
  ],
};

export const oceaniaExpansionDice: Dice = {
  name: "Oceania",
  faces: [
    { foods: ["nectar", "seed"] },
    { foods: ["invertebrate"] },
    { foods: ["fish"] },
    { foods: ["nectar", "fruit"] },
    { foods: ["rodent"] },
    { foods: ["seed", "invertebrate"] },
  ],
};
