import { describe, expect, it } from 'vitest';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import { computeBird } from '@/compute/computeHelper';
import { buildByoBirdConfig, type ByoState } from '@/render/renderByo';

function makeBaseByoState(overrides: Partial<ByoState> = {}): ByoState {
  return {
    name: 'Custom Bird Power',
    wingsearchId: 0,
    diceKey: 'base',
    computeMode: 'roll-any-x-dice',
    targets: ['seed'],
    mode: 'single',
    diceCount: 3,
    iterateDice: false,
    rolls: 1,
    iterateRolls: false,
    matchTarget: 2,
    oppositeTarget: false,
    sumAcrossRolls: false,
    withholdSuccess: false,
    consecutiveSuccess: false,
    reroll: false,
    ...overrides,
  };
}

describe('BYO BirdConfig + computeBird', () => {
  it('computes roll-any-x-dice with Base and Oceania dice', () => {
    const baseBird = buildByoBirdConfig(makeBaseByoState({ diceKey: 'base', targets: ['seed'], diceCount: 3 }));
    const baseResults = computeBird(baseBird, baseGameDice);
    expect(baseResults).toHaveLength(1);
    expect(baseResults[0].diceType).toBe(baseGameDice);
    // p(seed) = 2/6 = 1/3 => 1 - (2/3)^3 = 19/27
    expect(baseResults[0].successProb).toBeCloseTo(19 / 27, 10);

    const oceaniaBird = buildByoBirdConfig(makeBaseByoState({ diceKey: 'oceania', targets: ['nectar'], diceCount: 2 }));
    const oceaniaResults = computeBird(oceaniaBird, oceaniaExpansionDice);
    expect(oceaniaResults).toHaveLength(1);
    expect(oceaniaResults[0].diceType).toBe(oceaniaExpansionDice);
    // p(nectar) = 2/6 = 1/3 => 1 - (2/3)^2 = 5/9
    expect(oceaniaResults[0].successProb).toBeCloseTo(5 / 9, 10);
  });

  it('computes push-your-luck and match-x-within-y across multiple rolls', () => {
    const pylBird = buildByoBirdConfig(makeBaseByoState({ computeMode: 'push-your-luck', rolls: 3, diceCount: 2 }));
    const pylResults = computeBird(pylBird, baseGameDice);
    expect(pylResults).toHaveLength(3);
    expect(pylResults[0].stepNumber).toBe(1);
    expect(pylResults[2].stepNumber).toBe(3);

    const matchBird = buildByoBirdConfig(
      makeBaseByoState({ computeMode: 'match-x-within-y', diceCount: 4, rolls: 3, matchTarget: 2 })
    );
    const matchResults = computeBird(matchBird, oceaniaExpansionDice);
    expect(matchResults).toHaveLength(3);
    expect(matchResults[2].successProb).toBeGreaterThan(matchResults[0].successProb);
  });

  it('computes unique-foods and unique-faces cleanly', () => {
    const uniqueFoods = buildByoBirdConfig(makeBaseByoState({ computeMode: 'unique-foods', diceCount: 4 }));
    const ufResults = computeBird(uniqueFoods, baseGameDice);
    expect(ufResults).toHaveLength(2);

    const uniqueFaces = buildByoBirdConfig(makeBaseByoState({ computeMode: 'unique-faces', diceCount: 4 }));
    const ufaResults = computeBird(uniqueFaces, oceaniaExpansionDice);
    expect(ufaResults).toHaveLength(2);
  });

  it('computes iterateDice and advanced modifiers (sumAcrossRolls, withholdSuccess, reroll)', () => {
    const iterBird = buildByoBirdConfig(
      makeBaseByoState({ computeMode: 'roll-dice-not-in-the-birdfeeder', diceCount: 5, iterateDice: true, mode: 'multiple' })
    );
    const iterResults = computeBird(iterBird, baseGameDice);
    expect(iterResults).toHaveLength(5);

    const sumBird = buildByoBirdConfig(
      makeBaseByoState({
        computeMode: 'reset-the-birdfeeder',
        diceCount: 3,
        rolls: 2,
        sumAcrossRolls: true,
        withholdSuccess: true,
        mode: 'multiple',
      })
    );
    const sumResults = computeBird(sumBird, oceaniaExpansionDice);
    expect(sumResults).toHaveLength(1);
    expect(sumResults[0].expectedValue).toBeGreaterThan(0);

    const rerollBird = buildByoBirdConfig(
      makeBaseByoState({ computeMode: 'roll-any-x-dice', diceCount: 2, reroll: true, oppositeTarget: true })
    );
    const rerollResults = computeBird(rerollBird, baseGameDice);
    expect(rerollResults).toHaveLength(1);
    expect(rerollResults[0].rerollApplied).toBe(true);
  });
});
