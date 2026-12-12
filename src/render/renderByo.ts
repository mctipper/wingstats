import type { BirdConfig, ComputeMode, Dice, Food, SingleMultiple } from '@/types';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import { computeBird } from '@/compute/computeHelper';
import { renderBirdCard } from '@/render/renderDetail';
import { camelCaseDisplay } from '@/utils';

export interface ByoState {
  name: string;
  diceKey: 'base' | 'oceania';
  computeMode: ComputeMode;
  targets: Food[];
  mode: SingleMultiple;
  diceCount: number;
  iterateDice: boolean;
  rolls: number;
  iterateRolls: boolean;
  matchTarget: number;
  oppositeTarget: boolean;
  sumAcrossRolls: boolean;
  withholdSuccess: boolean;
  consecutiveSuccess: boolean;
  reroll: boolean;
}

const COMPUTE_MODES: Array<{ value: ComputeMode; label: string }> = [
  { value: 'roll-dice-not-in-the-birdfeeder', label: 'Roll dice not in the birdfeeder' },
  { value: 'roll-any-x-dice', label: 'Roll any X dice' },
  { value: 'push-your-luck', label: 'Push your luck' },
  { value: 'match-x-within-y', label: 'Match X within Y rolls' },
  { value: 'reset-the-birdfeeder', label: 'Reset the birdfeeder' },
  { value: 'unique-foods', label: 'Unique foods' },
  { value: 'unique-faces', label: 'Unique faces' },
];

const ALL_FOODS: Food[] = ['seed', 'slug', 'fish', 'cherry', 'rodent', 'nectar'];

export function buildByoBirdConfig(state: ByoState): BirdConfig {
  const isUniqueMode = state.computeMode === 'unique-foods' || state.computeMode === 'unique-faces';
  const target = isUniqueMode ? '' : state.targets.join(',');

  return {
    name: state.name.trim() || 'Custom Bird Power',
    wingsearchId: 0,
    expansion: state.diceKey === 'oceania' ? 'oceania' : 'base',
    computeMode: state.computeMode,
    diceCount: state.diceCount,
    iterateDice: state.iterateDice,
    iterateRolls: state.iterateRolls,
    rolls: state.rolls,
    target,
    matchTarget: state.matchTarget,
    oppositeTarget: state.oppositeTarget,
    sumAcrossRolls: state.sumAcrossRolls,
    withholdSuccess: state.withholdSuccess,
    consecutiveSuccess: state.consecutiveSuccess,
    reroll: state.reroll,
    mode: state.mode,
  };
}

function getSelectedDice(diceKey: 'base' | 'oceania'): Dice {
  return diceKey === 'oceania' ? oceaniaExpansionDice : baseGameDice;
}

export function renderByoContent(pageContent: HTMLElement): void {
  const state: ByoState = {
    name: 'Custom Bird Power',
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
  };

  const wrapper = document.createElement('div');
  wrapper.className = 'subpage-container';
  pageContent.appendChild(wrapper);

  const formCard = document.createElement('section');
  formCard.className = 'bird-section form-card';
  wrapper.appendChild(formCard);

  const outputContainer = document.createElement('div');
  wrapper.appendChild(outputContainer);

  const renderOutput = () => {
    outputContainer.innerHTML = '';
    const bird = buildByoBirdConfig(state);
    const dice = getSelectedDice(state.diceKey);
    const results = computeBird(bird, dice);
    renderBirdCard(outputContainer, bird, results, { showTopBtn: false });
  };

  const renderControls = () => {
    formCard.innerHTML = '';

    const heading = document.createElement('h3');
    heading.textContent = 'Build Your Own';
    formCard.appendChild(heading);

    const intro = document.createElement('p');
    intro.className = 'bird-key-details';
    intro.textContent = 'Configure a custom bird power and inspect its live probability breakdown and expected value.';
    formCard.appendChild(intro);

    const isUniqueMode = state.computeMode === 'unique-foods' || state.computeMode === 'unique-faces';
    const supportsIterateDice =
      state.computeMode === 'roll-any-x-dice' || state.computeMode === 'roll-dice-not-in-the-birdfeeder';
    const isStandardMode =
      state.computeMode === 'roll-any-x-dice' ||
      state.computeMode === 'roll-dice-not-in-the-birdfeeder' ||
      state.computeMode === 'reset-the-birdfeeder';
    const showRolls = !isUniqueMode;
    const showMatchTarget =
      state.computeMode === 'match-x-within-y' || (isStandardMode && state.rolls > 1 && !state.sumAcrossRolls);

    // Name & Dice Set row
    const topGrid = document.createElement('div');
    topGrid.className = 'form-grid';

    const nameField = document.createElement('div');
    nameField.className = 'form-field';
    const nameLabel = document.createElement('label');
    nameLabel.className = 'form-label';
    nameLabel.htmlFor = 'byo-name';
    nameLabel.textContent = 'Power Name';
    const nameInput = document.createElement('input');
    nameInput.id = 'byo-name';
    nameInput.type = 'text';
    nameInput.className = 'form-input';
    nameInput.placeholder = 'Custom Bird Power';
    nameInput.value = state.name;
    nameInput.oninput = () => {
      state.name = nameInput.value;
      renderOutput();
    };
    nameField.appendChild(nameLabel);
    nameField.appendChild(nameInput);
    topGrid.appendChild(nameField);

    const diceField = document.createElement('div');
    diceField.className = 'form-field';
    const diceLabel = document.createElement('label');
    diceLabel.className = 'form-label';
    diceLabel.textContent = 'Dice Set';
    diceField.appendChild(diceLabel);
    const diceToggle = document.createElement('div');
    diceToggle.className = 'segmented-group';
    (['base', 'oceania'] as const).forEach((key) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `segmented-btn${state.diceKey === key ? ' is-active' : ''}`;
      btn.textContent = key === 'base' ? 'Base' : 'Oceania';
      btn.onclick = () => {
        if (state.diceKey === key) return;
        state.diceKey = key;
        if (key === 'base') {
          state.targets = state.targets.filter((t) => t !== 'nectar');
          if (state.targets.length === 0) state.targets = ['seed'];
        }
        renderControls();
        renderOutput();
      };
      diceToggle.appendChild(btn);
    });
    diceField.appendChild(diceToggle);
    topGrid.appendChild(diceField);
    formCard.appendChild(topGrid);

    // Power Type & Success Counting row
    const modeGrid = document.createElement('div');
    modeGrid.className = 'form-grid';

    const powerField = document.createElement('div');
    powerField.className = 'form-field';
    const powerLabel = document.createElement('label');
    powerLabel.className = 'form-label';
    powerLabel.htmlFor = 'byo-power-type';
    powerLabel.textContent = 'Power Type';
    const powerSelect = document.createElement('select');
    powerSelect.id = 'byo-power-type';
    powerSelect.className = 'form-select';
    COMPUTE_MODES.forEach((opt) => {
      const option = document.createElement('option');
      option.value = opt.value;
      option.textContent = opt.label;
      option.selected = state.computeMode === opt.value;
      powerSelect.appendChild(option);
    });
    powerSelect.onchange = () => {
      state.computeMode = powerSelect.value as ComputeMode;
      if (state.computeMode !== 'roll-any-x-dice' && state.computeMode !== 'roll-dice-not-in-the-birdfeeder') {
        state.iterateDice = false;
      }
      if (state.computeMode === 'unique-foods' || state.computeMode === 'unique-faces') {
        state.iterateRolls = false;
      }
      renderControls();
      renderOutput();
    };
    powerField.appendChild(powerLabel);
    powerField.appendChild(powerSelect);
    modeGrid.appendChild(powerField);

    const countingField = document.createElement('div');
    countingField.className = 'form-field';
    const countingLabel = document.createElement('label');
    countingLabel.className = 'form-label';
    countingLabel.textContent = 'Success Counting';
    countingField.appendChild(countingLabel);
    const countingToggle = document.createElement('div');
    countingToggle.className = 'segmented-group';
    (
      [
        { value: 'single', label: 'Single success' },
        { value: 'multiple', label: 'Multiple successes' },
      ] as const
    ).forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `segmented-btn${state.mode === opt.value ? ' is-active' : ''}`;
      btn.textContent = opt.label;
      btn.disabled = isUniqueMode;
      btn.onclick = () => {
        state.mode = opt.value;
        renderControls();
        renderOutput();
      };
      countingToggle.appendChild(btn);
    });
    countingField.appendChild(countingToggle);
    modeGrid.appendChild(countingField);
    formCard.appendChild(modeGrid);

    // Target(s)
    if (!isUniqueMode) {
      const targetField = document.createElement('div');
      targetField.className = 'form-field';
      const targetLabel = document.createElement('label');
      targetLabel.className = 'form-label';
      targetLabel.textContent = 'Target Food(s)';
      targetField.appendChild(targetLabel);

      const chips = document.createElement('div');
      chips.className = 'chip-group';
      ALL_FOODS.forEach((food) => {
        const isNectarDisabled = food === 'nectar' && state.diceKey === 'base';
        const isChecked = state.targets.includes(food);

        const chip = document.createElement('label');
        chip.className = `chip-label${isChecked ? ' is-selected' : ''}${isNectarDisabled ? ' is-disabled' : ''}`;

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = isChecked;
        cb.disabled = isNectarDisabled;
        cb.onchange = () => {
          if (cb.checked) {
            if (!state.targets.includes(food)) state.targets.push(food);
          } else {
            state.targets = state.targets.filter((t) => t !== food);
          }
          renderControls();
          renderOutput();
        };

        const span = document.createElement('span');
        span.textContent = camelCaseDisplay(food);

        chip.appendChild(cb);
        chip.appendChild(span);
        chips.appendChild(chip);
      });
      targetField.appendChild(chips);
      formCard.appendChild(targetField);
    }

    // Dice & Roll Parameters
    const paramsGrid = document.createElement('div');
    paramsGrid.className = 'form-grid';

    const diceCountField = document.createElement('div');
    diceCountField.className = 'form-field';
    const diceCountLabel = document.createElement('label');
    diceCountLabel.className = 'form-label';
    diceCountLabel.textContent = 'Number of Dice';
    diceCountField.appendChild(diceCountLabel);

    const diceCountToggle = document.createElement('div');
    diceCountToggle.className = 'segmented-group';
    for (let n = 1; n <= 5; n += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `segmented-btn${state.diceCount === n ? ' is-active' : ''}`;
      btn.textContent = String(n);
      btn.onclick = () => {
        state.diceCount = n;
        renderControls();
        renderOutput();
      };
      diceCountToggle.appendChild(btn);
    }
    diceCountField.appendChild(diceCountToggle);

    if (supportsIterateDice) {
      const iterDiceLabel = document.createElement('label');
      iterDiceLabel.className = 'checkbox-inline';
      const iterDiceCb = document.createElement('input');
      iterDiceCb.type = 'checkbox';
      iterDiceCb.checked = state.iterateDice;
      iterDiceCb.onchange = () => {
        state.iterateDice = iterDiceCb.checked;
        if (state.iterateDice) state.iterateRolls = false;
        renderControls();
        renderOutput();
      };
      iterDiceLabel.appendChild(iterDiceCb);
      iterDiceLabel.appendChild(document.createTextNode('Iterate 1–N dice'));
      diceCountField.appendChild(iterDiceLabel);
    }
    paramsGrid.appendChild(diceCountField);

    if (showRolls) {
      const rollsField = document.createElement('div');
      rollsField.className = 'form-field';
      const rollsLabel = document.createElement('label');
      rollsLabel.className = 'form-label';
      rollsLabel.textContent = 'Number of Rolls';
      rollsField.appendChild(rollsLabel);

      const rollsToggle = document.createElement('div');
      rollsToggle.className = 'segmented-group';
      for (let r = 1; r <= 5; r += 1) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `segmented-btn${state.rolls === r ? ' is-active' : ''}`;
        btn.textContent = String(r);
        btn.onclick = () => {
          state.rolls = r;
          renderControls();
          renderOutput();
        };
        rollsToggle.appendChild(btn);
      }
      rollsField.appendChild(rollsToggle);

      if (isStandardMode) {
        const iterRollsLabel = document.createElement('label');
        iterRollsLabel.className = 'checkbox-inline';
        const iterRollsCb = document.createElement('input');
        iterRollsCb.type = 'checkbox';
        iterRollsCb.checked = state.iterateRolls;
        iterRollsCb.onchange = () => {
          state.iterateRolls = iterRollsCb.checked;
          if (state.iterateRolls) state.iterateDice = false;
          renderControls();
          renderOutput();
        };
        iterRollsLabel.appendChild(iterRollsCb);
        iterRollsLabel.appendChild(document.createTextNode('Iterate rolls'));
        rollsField.appendChild(iterRollsLabel);
      }
      paramsGrid.appendChild(rollsField);
    }

    if (showMatchTarget) {
      const matchField = document.createElement('div');
      matchField.className = 'form-field';
      const matchLabel = document.createElement('label');
      matchLabel.className = 'form-label';
      matchLabel.htmlFor = 'byo-match-target';
      matchLabel.textContent = 'Match Target';
      const matchInput = document.createElement('input');
      matchInput.id = 'byo-match-target';
      matchInput.type = 'number';
      matchInput.min = '1';
      matchInput.max = '25';
      matchInput.className = 'form-input form-input--narrow';
      matchInput.value = String(state.matchTarget);
      matchInput.oninput = () => {
        const parsed = parseInt(matchInput.value, 10);
        if (!Number.isNaN(parsed) && parsed >= 1) {
          state.matchTarget = parsed;
          renderOutput();
        }
      };
      matchField.appendChild(matchLabel);
      matchField.appendChild(matchInput);
      paramsGrid.appendChild(matchField);
    }

    formCard.appendChild(paramsGrid);

    // Advanced Modifiers
    if (!isUniqueMode) {
      const advField = document.createElement('div');
      advField.className = 'form-field';
      const advLabel = document.createElement('label');
      advLabel.className = 'form-label';
      advLabel.textContent = 'Advanced Modifiers';
      advField.appendChild(advLabel);

      const advGrid = document.createElement('div');
      advGrid.className = 'adv-grid';

      const modifiers: Array<{ key: keyof Pick<ByoState, 'oppositeTarget' | 'sumAcrossRolls' | 'withholdSuccess' | 'consecutiveSuccess' | 'reroll'>; label: string }> = [
        { key: 'oppositeTarget', label: 'Targeting opposite' },
        { key: 'sumAcrossRolls', label: 'Sum across rolls' },
        { key: 'withholdSuccess', label: 'Withhold success dice' },
        { key: 'consecutiveSuccess', label: 'Consecutive success' },
        { key: 'reroll', label: 'Reroll on all-miss / qualifying roll' },
      ];

      modifiers.forEach(({ key, label }) => {
        const lbl = document.createElement('label');
        lbl.className = 'checkbox-inline';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = state[key];
        cb.onchange = () => {
          state[key] = cb.checked;
          renderControls();
          renderOutput();
        };
        lbl.appendChild(cb);
        lbl.appendChild(document.createTextNode(label));
        advGrid.appendChild(lbl);
      });

      advField.appendChild(advGrid);
      formCard.appendChild(advField);
    }
  };

  renderControls();
  renderOutput();
}
