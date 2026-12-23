import type { BirdConfig, Dice, ComputeResult } from '@/types';
import { ProbabilityHelper } from '@/compute/probabilityHelper';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';

interface StandardForDiceCountOptions {
  diceCountOverride?: number;
  rollsOverride?: number;
}

/**
 * Per-die chance of scoring towards a match target: with `oppositeTarget` it is
 * the non-selected foods that are being matched.
 */
function countedProbability(bird: BirdConfig, targetProb: number): number {
  return bird.oppositeTarget ? 1 - targetProb : targetProb;
}

/**
 * Chance that a full pool shows one identical face that does not count, which is
 * what permits a reroll. Zero when the bird has no reroll.
 */
function rerollMassFor(bird: BirdConfig, diceType: Dice, diceCount: number, countedProb: number): number {
  if (!bird.reroll) return 0;
  const faces = diceType.faces.length;
  const uncountedFaces = Math.round((1 - countedProb) * faces);
  return uncountedFaces * Math.pow(1 / faces, diceCount);
}

function standardForDiceCount(
  bird: BirdConfig,
  diceType: Dice,
  options: StandardForDiceCountOptions = {}
): ComputeResult {
  const diceCount = options.diceCountOverride ?? bird.diceCount ?? 1;
  const rolls = options.rollsOverride ?? bird.rolls ?? 1;
  const pred = ProbabilityHelper.makePredicate(bird.target);
  const p = ProbabilityHelper.targetProbabilityPerFace(diceType, pred);
  const reroll = !!bird.reroll;
  const opposite = !!bird.oppositeTarget;
  const mode = bird.mode;

  // Judged on the bird rather than the override, so every iterated row (roll 1
  // included) is computed the same way.
  const multiRollPower = (bird.rolls ?? 1) > 1;
  const goal = bird.matchTarget ?? 0;

  // when wanting to sum up all the success across rolls (independent rolls)
  if (bird.sumAcrossRolls && multiRollPower) {
    const counted = countedProbability(bird, p);
    const rerollMass = rerollMassFor(bird, diceType, diceCount, counted);
    const withhold = !!bird.withholdSuccess;
    const dist = ProbabilityHelper.cumulativeSuccessDistribution(diceCount, rolls, counted, withhold, rerollMass);

    let successProb = 1 - dist[0];
    // A single opposite success means no selected food ever shows, matching the
    // single-roll case: every die of every roll counts. Withholding empties the
    // pool after one such roll.
    if (opposite && mode === 'single') {
      const allCounted = ProbabilityHelper.rerolledDistribution(diceCount, counted, rerollMass)[diceCount];
      successProb = Math.pow(allCounted, withhold ? 1 : rolls);
    }
    const expectedValue = dist.reduce((s, prob, i) => s + i * prob, 0);
    return {
      diceCount,
      diceType,
      distribution: dist,
      failureProb: 1 - successProb,
      successProb,
      expectedValue,
      rerollApplied: rerollMass > 0,
      rerollProbability: rerollMass,
    };
  }

  // matchTarget is a threshold, on one roll or many. When summing it is only the
  // maximum score, so it never applies there. A single roll needing one hit is
  // left to the base case, which also reports the gain distribution; except an
  // opposite single success, where the base case would mean "no target at all".
  const oppositeSingle = opposite && mode === 'single';
  if (!bird.sumAcrossRolls && goal > 0 && (multiRollPower || goal > 1 || oppositeSingle)) {
    const counted = countedProbability(bird, p);
    const rerollMass = rerollMassFor(bird, diceType, diceCount, counted);
    const dist = ProbabilityHelper.cumulativeSuccessDistribution(diceCount, rolls, counted, !!bird.withholdSuccess, rerollMass);
    let successProb = 0;
    for (let k = goal; k < dist.length; k++) successProb += dist[k];
    // With an opposite target the goal counts dice, not points earned, so a
    // single success is still worth one.
    const expectedValue = oppositeSingle ? successProb : goal * successProb;
    return {
      diceCount,
      diceType,
      distribution: dist,
      failureProb: 1 - successProb,
      successProb,
      expectedValue,
      rerollApplied: rerollMass > 0,
      rerollProbability: rerollMass,
    };
  }

  // Base case! single-roll binomial with optional reroll conditioning
  const distTarget = ProbabilityHelper.distributionCounts(diceCount, p);
  const distUsed =
    opposite && mode === 'multiple' ? ProbabilityHelper.distributionCounts(diceCount, 1 - p) : distTarget;

  const failureRaw = distTarget[0];
  const faceProb = 1 / diceType.faces.length;
  const rerollFaceCount = opposite
    ? diceType.faces.filter((f) => pred(f)).length
    : diceType.faces.filter((f) => !pred(f)).length;
  const pReroll = rerollFaceCount * Math.pow(faceProb, diceCount);

  const kRerollInTarget = opposite ? diceCount : 0;
  const kRerollInUsed = opposite && mode === 'multiple' ? 0 : kRerollInTarget;

  const usedZeroRaw = distUsed[0];
  let expRaw = 0;
  for (let k = 0; k <= diceCount; k++) expRaw += k * (distUsed[k] || 0);

  let failureIntermediate: number;
  let usedZeroIntermediate: number;
  let expectedValue: number;

  if (reroll && pReroll > 0) {
    const rerollContribToZeroTarget = kRerollInTarget === 0 ? pReroll : 0;
    failureIntermediate = (failureRaw - rerollContribToZeroTarget) / (1 - pReroll);

    const rerollContribToUsedZero = kRerollInUsed === 0 ? pReroll : 0;
    usedZeroIntermediate = (usedZeroRaw - rerollContribToUsedZero) / (1 - pReroll);

    expectedValue = (expRaw - kRerollInUsed * pReroll) / (1 - pReroll);
  } else {
    failureIntermediate = failureRaw;
    usedZeroIntermediate = usedZeroRaw;
    expectedValue = expRaw;
  }

  let successFinal: number;
  if (mode === 'single') {
    successFinal = opposite ? failureIntermediate : 1 - failureIntermediate;
    expectedValue = successFinal;
  } else {
    successFinal = 1 - usedZeroIntermediate;
  }

  let distOut = distUsed;
  if (reroll && pReroll > 0) {
    const conditioned = distUsed.slice();
    conditioned[kRerollInUsed] = Math.max(0, conditioned[kRerollInUsed] - pReroll);
    const norm = 1 - pReroll;
    for (let i = 0; i < conditioned.length; i++) {
      conditioned[i] /= Math.max(1e-9, norm);
    }
    distOut = conditioned;
  }

  return {
    diceCount,
    diceType,
    distribution: distOut,
    failureProb: 1 - successFinal,
    successProb: successFinal,
    expectedValue,
    rerollApplied: reroll && pReroll > 0,
    rerollProbability: pReroll,
  };
}

/**
 * Distribution of distinct foods showing across the pool, for both dice sets.
 *
 * A two-food face deliberately counts as both foods, so one die can yield two:
 * this is how the unique-foods power works, not an oversight.
 */
function computeUniqueFoods(bird: BirdConfig): ComputeResult[] {
  const diceCount = bird.diceCount;
  const results: ComputeResult[] = [];

  for (const die of [baseGameDice, oceaniaExpansionDice]) {
    const foodSet = new Set<string>();
    for (const f of die.faces) for (const food of f.foods) foodSet.add(food);
    const foods = Array.from(foodSet);
    const m = foods.length;
    const faceMasks: number[] = die.faces.map((f) => {
      let mask = 0;
      for (const food of f.foods) {
        const idx = foods.indexOf(food);
        if (idx >= 0) mask |= 1 << idx;
      }
      return mask;
    });

    const states = 1 << m;
    let dp = new Array(states).fill(0);
    dp[0] = 1;
    const faceProb = 1 / die.faces.length;

    for (let roll = 0; roll < diceCount; roll++) {
      const next = new Array(states).fill(0);
      for (let mask = 0; mask < states; mask++) {
        const baseProb = dp[mask];
        if (baseProb === 0) continue;
        for (const fm of faceMasks) {
          next[mask | fm] += baseProb * faceProb;
        }
      }
      dp = next;
    }

    const dist = new Array(m + 1).fill(0);
    for (let mask = 0; mask < states; mask++) {
      const pc = mask.toString(2).split('0').join('').length;
      dist[pc] += dp[mask];
    }

    let exp = 0;
    for (let k = 0; k < dist.length; k++) exp += k * dist[k];

    results.push({
      diceCount,
      diceType: die,
      distribution: dist,
      failureProb: dist[0],
      successProb: 1 - dist[0],
      expectedValue: exp,
      rerollApplied: false,
      rerollProbability: 0,
    });
  }

  return results;
}

function computeUniqueFaces(bird: BirdConfig): ComputeResult[] {
  const diceCount = bird.diceCount;
  const results: ComputeResult[] = [];

  for (const die of [baseGameDice, oceaniaExpansionDice]) {
    const numFaces = die.faces.length;
    const maxUnique = Math.min(diceCount, numFaces);

    let dp = new Array(maxUnique + 1).fill(0);
    dp[0] = 1;

    for (let roll = 0; roll < diceCount; roll++) {
      const next = new Array(maxUnique + 1).fill(0);
      for (let unique = 0; unique <= Math.min(roll, maxUnique); unique++) {
        if (dp[unique] === 0) continue;
        const probNewFace = (numFaces - unique) / numFaces;
        const probOldFace = unique / numFaces;
        if (unique + 1 <= maxUnique) next[unique + 1] += dp[unique] * probNewFace;
        next[unique] += dp[unique] * probOldFace;
      }
      dp = next;
    }
    const dist = dp;

    let exp = 0;
    for (let k = 1; k <= maxUnique; k++) exp += k * dist[k];

    results.push({
      diceCount,
      diceType: die,
      distribution: dist,
      failureProb: dist[0],
      successProb: 1 - dist[0],
      expectedValue: exp,
      rerollApplied: false,
      rerollProbability: 0,
    });
  }

  return results;
}

function computePushYourLuck(bird: BirdConfig, diceType: Dice): ComputeResult[] {
  const rolls = bird.rolls ?? 1;
  const pred = ProbabilityHelper.makePredicate(bird.target);
  const pFailPerRoll = ProbabilityHelper.probExactly(0, bird.diceCount, ProbabilityHelper.targetProbabilityPerFace(diceType, pred));
  // const pFailPerRoll = ProbabilityHelper.distributionCounts(
  //   bird.diceCount,
  //   ProbabilityHelper.targetProbabilityPerFace(diceType, pred),
  // )[0];
  const pSuccessPerRoll = 1 - pFailPerRoll;
  const arr: ComputeResult[] = [];

  for (let t = 1; t <= rolls; t++) {
    const probAllSuccess = Math.pow(pSuccessPerRoll, t);
    arr.push({
      diceCount: bird.diceCount,
      diceType,
      distribution: [],
      failureProb: 1 - probAllSuccess,
      successProb: probAllSuccess,
      expectedValue: t * probAllSuccess,
      rerollApplied: false,
      rerollProbability: 0,
      stepNumber: t,
    });
  }

  return arr;
}

function computeMatchXWithinY(bird: BirdConfig, diceType: Dice): ComputeResult[] {
  const diceCount = bird.diceCount;
  const rolls = bird.rolls ?? 1;
  const goal = bird.matchTarget ?? 1;
  const pred = ProbabilityHelper.makePredicate(bird.target);
  const p = countedProbability(bird, ProbabilityHelper.targetProbabilityPerFace(diceType, pred));

  const results: ComputeResult[] = [];
  let dist = new Array(goal + 1).fill(0);
  dist[0] = 1;

  for (let r = 1; r <= rolls; r++) {
    const next = new Array(goal + 1).fill(0);
    for (let s = 0; s <= goal; s++) {
      const probSoFar = dist[s];
      if (probSoFar === 0) continue;
      const currentDice = Math.max(0, diceCount - s);
      for (let k = 0; k <= currentDice; k++) {
        const pK = ProbabilityHelper.probExactly(k, currentDice, p);
        const newS = Math.min(goal, s + k);
        next[newS] += probSoFar * pK;
      }
    }
    dist = next;

    const successProb = dist[goal];
    const ev = dist.reduce((acc, prob, s) => acc + prob * s, 0);

    results.push({
      diceCount,
      diceType,
      distribution: [],
      failureProb: 1 - successProb,
      successProb,
      expectedValue: ev,
      rerollApplied: false,
      rerollProbability: 0,
      stepNumber: r,
    });
  }

  return results;
}

export function computeBird(bird: BirdConfig, diceType: Dice): ComputeResult[] {
  switch (bird.computeMode) {
    case 'unique-foods':
      return computeUniqueFoods(bird);

    case 'unique-faces':
      return computeUniqueFaces(bird);

    case 'push-your-luck':
      return computePushYourLuck(bird, diceType);

    case 'match-x-within-y':
      return computeMatchXWithinY(bird, diceType);

    case 'reset-the-birdfeeder':
    case 'roll-dice-not-in-the-birdfeeder':
    case 'roll-any-x-dice': {
      if (bird.iterateDice) {
        const arr: ComputeResult[] = [];
        for (let d = 1; d <= bird.diceCount; d++) {
          arr.push(standardForDiceCount(bird, diceType, {diceCountOverride: d}));
        }
        return arr;
      }
      if (bird.iterateRolls) {
        const arr: ComputeResult[] = [];
        for (let r = 1; r <= bird.rolls; r++) {
          arr.push(standardForDiceCount(bird, diceType, {rollsOverride: r}));
        }
        return arr;
      }

      return [standardForDiceCount(bird, diceType)];
    }

    default:
      throw new Error(`Unhandled computeMode: ${(bird as any).computeMode}`);
  }
}
