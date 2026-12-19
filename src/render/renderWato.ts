import type { Dice, Food } from '@/types';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import { formatPercent, camelCaseDisplay } from '@/utils';
import {
  computeExactFacesProbability,
  computeFoodConditionsProbability,
  formatFaceLabel,
  getAvailableFoods,
  type FoodComparator,
  type FoodCondition,
} from '@/compute/watoHelper';

type WatoMode = 'exact-faces' | 'food-conditions';

interface WatoState {
  diceKey: 'base' | 'oceania';
  diceCount: number;
  queryMode: WatoMode;
  faceCounts: number[];
  anythingCount: number;
  conditions: FoodCondition[];
}

function getDice(diceKey: 'base' | 'oceania'): Dice {
  return diceKey === 'oceania' ? oceaniaExpansionDice : baseGameDice;
}

function buildQuerySummary(state: WatoState, dice: Dice): string {
  const diceLabel = `${dice.name ?? state.diceKey} dice`;
  const countLabel = `${state.diceCount} di${state.diceCount === 1 ? 'e' : 'ce'}`;

  if (state.queryMode === 'exact-faces') {
    const parts = dice.faces
      .map((face, i) => (state.faceCounts[i] > 0 ? `${state.faceCounts[i]}× ${formatFaceLabel(face)}` : null))
      .filter((x): x is string => x !== null);

    if (state.anythingCount > 0) {
      parts.push(`${state.anythingCount}× anything`);
    }

    return `${diceLabel} • ${countLabel} • ${parts.length > 0 ? parts.join(', ') : 'No faces assigned'}`;
  }

  const condParts = state.conditions.map((c) => {
    const cmp = c.comparator === 'at_least' ? 'at least' : 'exactly';
    return `${cmp} ${c.count} ${c.food}`;
  });
  return `${diceLabel} • ${countLabel} • ${condParts.join(' AND ')}`;
}

/** Renders the WATO query form and its single-roll probability result card. */
export function renderWatoContent(pageContent: HTMLElement): void {
  const state: WatoState = {
    diceKey: 'base',
    diceCount: 5,
    queryMode: 'food-conditions',
    faceCounts: [5, 0, 0, 0, 0, 0],
    anythingCount: 0,
    conditions: [{ comparator: 'at_least', count: 1, food: 'seed' }],
  };

  const wrapper = document.createElement('div');
  wrapper.className = 'subpage-container';
  pageContent.appendChild(wrapper);

  const controlsCard = document.createElement('section');
  controlsCard.className = 'bird-section form-card';
  wrapper.appendChild(controlsCard);

  const resultContainer = document.createElement('div');
  wrapper.appendChild(resultContainer);

  const renderResult = () => {
    resultContainer.innerHTML = '';
    const dice = getDice(state.diceKey);
    const result =
      state.queryMode === 'exact-faces'
        ? computeExactFacesProbability(dice, state.diceCount, state.faceCounts, state.anythingCount)
        : computeFoodConditionsProbability(dice, state.diceCount, state.conditions);

    const card = document.createElement('section');
    card.className = 'bird-section wato-result-card';

    const title = document.createElement('h3');
    title.textContent = 'Single-Roll Odds';
    card.appendChild(title);

    const summary = document.createElement('div');
    summary.className = 'bird-key-details';
    summary.textContent = buildQuerySummary(state, dice);
    card.appendChild(summary);

    if (!result.valid) {
      const err = document.createElement('p');
      err.className = 'wato-validation-msg';
      err.textContent = result.error ?? 'Invalid query.';
      card.appendChild(err);
    } else {
      const metrics = document.createElement('div');
      metrics.className = 'wato-metrics';

      const probBox = document.createElement('div');
      probBox.className = 'wato-metric-box';
      const probLabel = document.createElement('span');
      probLabel.className = 'wato-metric-label';
      probLabel.textContent = 'Probability';
      const probValue = document.createElement('span');
      probValue.className = 'wato-metric-value';
      probValue.textContent = result.probability === 0 ? '0.00%' : formatPercent(result.probability);
      probBox.appendChild(probLabel);
      probBox.appendChild(probValue);

      const oddsBox = document.createElement('div');
      oddsBox.className = 'wato-metric-box';
      const oddsLabel = document.createElement('span');
      oddsLabel.className = 'wato-metric-label';
      oddsLabel.textContent = 'Odds';
      const oddsValue = document.createElement('span');
      oddsValue.className = 'wato-metric-value';
      oddsValue.textContent = result.oneIn === null ? 'Impossible' : `1 in ${result.oneIn.toFixed(2)}`;
      oddsBox.appendChild(oddsLabel);
      oddsBox.appendChild(oddsValue);

      metrics.appendChild(probBox);
      metrics.appendChild(oddsBox);
      card.appendChild(metrics);
    }

    resultContainer.appendChild(card);
  };

  const renderControls = () => {
    controlsCard.innerHTML = '';
    const dice = getDice(state.diceKey);
    const availableFoods = getAvailableFoods(dice);

    // Top row: Dice Set & Number of Dice
    const topGrid = document.createElement('div');
    topGrid.className = 'form-grid';

    // Dice Set
    const diceGroup = document.createElement('div');
    diceGroup.className = 'form-field';
    const diceLabel = document.createElement('label');
    diceLabel.className = 'form-label';
    diceLabel.textContent = 'Dice Set';
    diceGroup.appendChild(diceLabel);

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
          // Nectar is not a Base-dice food, so drop any nectar conditions and
          // fall back to a sensible default if every row was removed.
          state.conditions = state.conditions.filter((c) => c.food !== 'nectar');
          if (state.conditions.length === 0) {
            state.conditions = [{ comparator: 'at_least', count: 1, food: 'seed' }];
          }
        }
        renderControls();
        renderResult();
      };
      diceToggle.appendChild(btn);
    });
    diceGroup.appendChild(diceToggle);
    topGrid.appendChild(diceGroup);

    // Number of Dice
    const countGroup = document.createElement('div');
    countGroup.className = 'form-field';
    const countLabel = document.createElement('label');
    countLabel.className = 'form-label';
    countLabel.textContent = 'Number of Dice';
    countGroup.appendChild(countLabel);

    const countToggle = document.createElement('div');
    countToggle.className = 'segmented-group';
    for (let n = 1; n <= 5; n += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `segmented-btn${state.diceCount === n ? ' is-active' : ''}`;
      btn.textContent = String(n);
      btn.onclick = () => {
        state.diceCount = n;
        state.faceCounts = state.faceCounts.map((c) => Math.min(c, n));
        state.anythingCount = Math.min(state.anythingCount, n);

        // Remove any overflow from exact-face assignments, preferring to keep
        // the specifically named faces and trimming the wildcard dice first.
        let overflow = state.faceCounts.reduce((sum, c) => sum + c, 0) + state.anythingCount - n;
        if (overflow > 0) {
          const fromAnything = Math.min(state.anythingCount, overflow);
          state.anythingCount -= fromAnything;
          overflow -= fromAnything;

          for (let i = state.faceCounts.length - 1; i >= 0 && overflow > 0; i -= 1) {
            const take = Math.min(state.faceCounts[i], overflow);
            state.faceCounts[i] -= take;
            overflow -= take;
          }
        }

        state.conditions = state.conditions.map((c) => ({
          ...c,
          count: Math.min(c.count, n),
        }));
        renderControls();
        renderResult();
      };
      countToggle.appendChild(btn);
    }
    countGroup.appendChild(countToggle);
    topGrid.appendChild(countGroup);
    controlsCard.appendChild(topGrid);

    // Query Mode tabs
    const modeField = document.createElement('div');
    modeField.className = 'form-field';
    const modeLabel = document.createElement('label');
    modeLabel.className = 'form-label';
    modeLabel.textContent = 'Query Mode';
    modeField.appendChild(modeLabel);

    const modeTabs = document.createElement('div');
    modeTabs.className = 'segmented-group';
    (
      [
        { key: 'food-conditions', label: 'Food Conditions' },
        { key: 'exact-faces', label: 'Exact Faces' },
      ] as const
    ).forEach(({ key, label }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `segmented-btn${state.queryMode === key ? ' is-active' : ''}`;
      btn.textContent = label;
      btn.onclick = () => {
        state.queryMode = key;
        renderControls();
        renderResult();
      };
      modeTabs.appendChild(btn);
    });
    modeField.appendChild(modeTabs);
    controlsCard.appendChild(modeField);

    // Mode-specific inputs
    if (state.queryMode === 'exact-faces') {
      const totalAssigned =
        state.faceCounts.reduce((sum, count) => sum + count, 0) + state.anythingCount;
      const status = document.createElement('div');
      status.className = `wato-face-status${totalAssigned === state.diceCount ? ' is-valid' : ' is-invalid'}`;
      const diff = state.diceCount - totalAssigned;
      if (diff === 0) {
        status.textContent = `Assigned: ${totalAssigned} / ${state.diceCount} dice`;
      } else if (diff > 0) {
        status.textContent = `Assigned: ${totalAssigned} / ${state.diceCount} dice (${diff} remaining)`;
      } else {
        status.textContent = `Assigned: ${totalAssigned} / ${state.diceCount} dice (${Math.abs(diff)} over)`;
      }
      controlsCard.appendChild(status);

      const faceGrid = document.createElement('div');
      faceGrid.className = 'wato-face-grid';

      dice.faces.forEach((face, idx) => {
        const row = document.createElement('div');
        row.className = 'wato-face-row';

        const name = document.createElement('span');
        name.className = 'wato-face-name';
        name.textContent = face.foods.map((f) => camelCaseDisplay(f)).join(' + ');
        row.appendChild(name);

        const stepper = document.createElement('div');
        stepper.className = 'stepper';

        const decBtn = document.createElement('button');
        decBtn.type = 'button';
        decBtn.className = 'stepper-btn';
        decBtn.textContent = '−';
        decBtn.disabled = state.faceCounts[idx] <= 0;
        decBtn.onclick = () => {
          state.faceCounts[idx] = Math.max(0, state.faceCounts[idx] - 1);
          renderControls();
          renderResult();
        };

        const valSpan = document.createElement('span');
        valSpan.className = 'stepper-value';
        valSpan.textContent = String(state.faceCounts[idx]);

        const incBtn = document.createElement('button');
        incBtn.type = 'button';
        incBtn.className = 'stepper-btn';
        incBtn.textContent = '+';
        incBtn.disabled = state.faceCounts[idx] >= state.diceCount || totalAssigned >= state.diceCount;
        incBtn.onclick = () => {
          state.faceCounts[idx] = Math.min(state.diceCount, state.faceCounts[idx] + 1);
          renderControls();
          renderResult();
        };

        stepper.appendChild(decBtn);
        stepper.appendChild(valSpan);
        stepper.appendChild(incBtn);
        row.appendChild(stepper);
        faceGrid.appendChild(row);
      });

      controlsCard.appendChild(faceGrid);

      const anythingRow = document.createElement('div');
      anythingRow.className = 'wato-face-row wato-anything-row';

      const anythingName = document.createElement('span');
      anythingName.className = 'wato-face-name';
      anythingName.textContent = 'Anything';
      anythingName.title = 'Dice that may show any face.';
      anythingRow.appendChild(anythingName);

      const anythingStepper = document.createElement('div');
      anythingStepper.className = 'stepper';

      const anythingDec = document.createElement('button');
      anythingDec.type = 'button';
      anythingDec.className = 'stepper-btn';
      anythingDec.textContent = '−';
      anythingDec.disabled = state.anythingCount <= 0;
      anythingDec.onclick = () => {
        state.anythingCount = Math.max(0, state.anythingCount - 1);
        renderControls();
        renderResult();
      };

      const anythingValue = document.createElement('span');
      anythingValue.className = 'stepper-value';
      anythingValue.textContent = String(state.anythingCount);

      const anythingInc = document.createElement('button');
      anythingInc.type = 'button';
      anythingInc.className = 'stepper-btn';
      anythingInc.textContent = '+';
      anythingInc.disabled =
        state.anythingCount >= state.diceCount || totalAssigned >= state.diceCount;
      anythingInc.onclick = () => {
        state.anythingCount = Math.min(state.diceCount, state.anythingCount + 1);
        renderControls();
        renderResult();
      };

      anythingStepper.appendChild(anythingDec);
      anythingStepper.appendChild(anythingValue);
      anythingStepper.appendChild(anythingInc);
      anythingRow.appendChild(anythingStepper);
      faceGrid.appendChild(anythingRow);
    } else {
      const condList = document.createElement('div');
      condList.className = 'wato-conditions-list';

      state.conditions.forEach((cond, idx) => {
        const row = document.createElement('div');
        row.className = 'wato-condition-row';

        if (idx > 0) {
          const andTag = document.createElement('span');
          andTag.className = 'wato-and-tag';
          andTag.textContent = 'AND';
          row.appendChild(andTag);
        }

        const rowControls = document.createElement('div');
        rowControls.className = 'wato-condition-controls';
        row.appendChild(rowControls);

        const cmpSelect = document.createElement('select');
        cmpSelect.className = 'form-select';
        (
          [
            { value: 'at_least', label: 'At least (≥)' },
            { value: 'exactly', label: 'Exactly (=)' },
          ] as const
        ).forEach((opt) => {
          const option = document.createElement('option');
          option.value = opt.value;
          option.textContent = opt.label;
          option.selected = cond.comparator === opt.value;
          cmpSelect.appendChild(option);
        });
        cmpSelect.onchange = () => {
          cond.comparator = cmpSelect.value as FoodComparator;
          renderResult();
        };
        rowControls.appendChild(cmpSelect);

        const countSelect = document.createElement('select');
        countSelect.className = 'form-select form-select--narrow';
        for (let k = 0; k <= state.diceCount; k += 1) {
          const option = document.createElement('option');
          option.value = String(k);
          option.textContent = String(k);
          option.selected = cond.count === k;
          countSelect.appendChild(option);
        }
        countSelect.onchange = () => {
          cond.count = Number(countSelect.value);
          renderResult();
        };
        rowControls.appendChild(countSelect);

        const foodSelect = document.createElement('select');
        foodSelect.className = 'form-select';
        availableFoods.forEach((food) => {
          const option = document.createElement('option');
          option.value = food;
          option.textContent = camelCaseDisplay(food);
          option.selected = cond.food === food;
          foodSelect.appendChild(option);
        });
        foodSelect.onchange = () => {
          cond.food = foodSelect.value as Food;
          renderResult();
        };
        rowControls.appendChild(foodSelect);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'icon-remove-btn';
        removeBtn.textContent = '✕';
        removeBtn.title = 'Remove condition';
        removeBtn.disabled = state.conditions.length <= 1;
        removeBtn.onclick = () => {
          if (state.conditions.length <= 1) return;
          state.conditions.splice(idx, 1);
          renderControls();
          renderResult();
        };
        rowControls.appendChild(removeBtn);

        condList.appendChild(row);
      });

      controlsCard.appendChild(condList);

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'secondary-btn';
      addBtn.textContent = '+ Add Condition';
      addBtn.onclick = () => {
        state.conditions.push({ comparator: 'at_least', count: 1, food: 'seed' });
        renderControls();
        renderResult();
      };
      controlsCard.appendChild(addBtn);
    }
  };

  renderControls();
  renderResult();
}
