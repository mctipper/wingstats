import type { DiceRollStrategy } from "@/types";

export const strategyDescriptions: Record<DiceRollStrategy, string> = {
  "Match-X-Within-Y-Rolls": "A unique game strategy where the player aims to match a specific number of target faces within a given number of rolls while withholding successful dice rolls each roll.",
  "Push-Your-Luck": "A risk-tolerance test: weigh the potential for a massive payout against the danger of losing everything. These stats model your expected value when purposefully stopping after X successful rolls.",
  "Reset-the-Birdfeeder": "Resetting the birdfeeder allows a maximum chance to match any target(s). Matching exactly 5 dice faces of a non-target results in a re-roll, ever so slightly improving the odds of success.",
  "Roll-Any-X-Dice": "A straightforward strategy where the player rolls a specified number of dice, aiming to achieve a target outcome(s).",
  "Roll-Dice-Outside-the-Birdfeeder": "This strategy involves rolling dice outside of the birdfeeder context, providing an variable approach to achieving the desired results.",
  "Unique-Foods": "A strategy focused on rolling dice to determine success based on the unique foods displayed on the dice faces. Re-roll is not permitted when all 5 dice faces show the same face.",
}
