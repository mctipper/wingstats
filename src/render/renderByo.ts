import type { BirdConfig, ComputeMode, Dice, Food, SingleMultiple } from '@/types';
import { baseGameDice, oceaniaExpansionDice } from '@/constants/dice';
import { computeBird } from '@/compute/computeHelper';
import { renderBirdCard } from '@/render/renderDetail';
import { createTooltipBtn } from '@/render/tooltip';
import { camelCaseDisplay } from '@/utils';
import { resolveMatchTarget } from '@/view/byoFields';
import { getModifierLock, type ModifierKey } from '@/view/byoModifierRules';

export interface ByoState {
  name: string;
  /** Non-zero only while the state mirrors a loaded catalog bird. */
  wingsearchId: number;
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
  reroll: boolean;
}

const COMPUTE_MODES: Array<{ value: ComputeMode; label: string }> = [
  { value: 'reset-the-birdfeeder', label: 'Reset the birdfeeder' },
  { value: 'roll-dice-not-in-the-birdfeeder', label: 'Roll dice not in the birdfeeder' },
  { value: 'roll-any-x-dice', label: 'Roll any X dice' },
  { value: 'push-your-luck', label: 'Push your luck' },
  { value: 'match-x-within-y', label: 'Match X within Y rolls' },
  { value: 'unique-foods', label: 'Unique foods' },
  { value: 'unique-faces', label: 'Unique faces' },
];

const ALL_FOODS: Food[] = ['seed', 'slug', 'fish', 'cherry', 'rodent', 'nectar'];
const FOOD_VALUES = new Set<string>(ALL_FOODS);
const COMPUTE_MODE_VALUES = new Set<string>(COMPUTE_MODES.map((mode) => mode.value));
const BYO_STORAGE_KEY = 'wingstats.byo.customBirds';

const MODIFIERS: Array<{ key: ModifierKey; label: string; description: string }> = [
  {
    key: 'oppositeTarget',
    label: 'Targeting opposite',
    description: 'Counts faces that do not match the selected target(s).',
  },
  {
    key: 'sumAcrossRolls',
    label: 'Sum across rolls',
    description: 'Adds successes across all rolls into one total.',
  },
  {
    key: 'withholdSuccess',
    label: 'Withhold success dice',
    description: 'Keeps successful dice out of the pool for later rolls.',
  },
  {
    key: 'reroll',
    label: 'Reroll on all equal non-target faces',
    description: 'Rerolls the pool when every die shows the same non-target face.',
  },
];

/** Help text for the form fields whose effect is not obvious from their label. */
const FIELD_TOOLTIPS = {
  successCounting:
    'Single success scores once, however many dice match. Multiple successes scores every matching die.',
  iterateDice:
    'Shows a separate result for each number of dice, from 1 up to the number selected. Cannot be combined with iterating rolls.',
  iterateRolls:
    'Shows a separate result for each number of rolls, from 1 up to the number selected. Cannot be combined with iterating dice.',
  matchTarget:
    'How many matching dice are needed to succeed, counted across all rolls. Only editable for Match X within Y rolls.',
} as const;

/** Returns true for compute modes that ignore the `target` property. */
function isUniqueMode(mode: ComputeMode): boolean {
  return mode === 'unique-foods' || mode === 'unique-faces';
}

/** Describes which BYO controls are meaningful for a given power type. */
export interface PowerCapabilities {
  target: boolean;
  successCounting: boolean;
  rolls: boolean;
  iterateDice: boolean;
  iterateRolls: boolean;
  /** Whether the match target can be edited; it is shown for every non-unique power. */
  matchTarget: boolean;
  oppositeTarget: boolean;
  sumAcrossRolls: boolean;
  withholdSuccess: boolean;
  /** Withhold success is part of the power model and cannot be toggled off. */
  withholdSuccessLocked: boolean;
  reroll: boolean;
}

/** Resolves the valid controls for each power type so invalid options are gated. */
export function getPowerCapabilities(mode: ComputeMode): PowerCapabilities {
  const base: PowerCapabilities = {
    target: false,
    successCounting: false,
    rolls: false,
    iterateDice: false,
    iterateRolls: false,
    matchTarget: false,
    oppositeTarget: false,
    sumAcrossRolls: false,
    withholdSuccess: false,
    withholdSuccessLocked: false,
    reroll: false,
  };

  if (isUniqueMode(mode)) return base;

  if (mode === 'push-your-luck') {
    return { ...base, target: true, rolls: true };
  }

  if (mode === 'match-x-within-y') {
    return {
      ...base,
      target: true,
      rolls: true,
      matchTarget: true,
      withholdSuccess: true,
      withholdSuccessLocked: true,
    };
  }

  return {
    target: true,
    successCounting: true,
    rolls: true,
    iterateDice: mode === 'roll-any-x-dice' || mode === 'roll-dice-not-in-the-birdfeeder',
    iterateRolls: true,
    matchTarget: false,
    oppositeTarget: true,
    sumAcrossRolls: true,
    withholdSuccess: true,
    withholdSuccessLocked: false,
    reroll: true,
  };
}

/** Clamps a numeric value to a whole-number range, falling back when invalid. */
function clampInteger(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/*
Normalises state after every user action so invalid combinations cannot leak
into the constructed BirdConfig (for example nectar targets on Base dice).
*/
export function normalizeState(state: ByoState): void {
  state.diceCount = clampInteger(state.diceCount, 1, 5, 1);
  state.rolls = clampInteger(state.rolls, 1, 5, 1);
  state.matchTarget = clampInteger(state.matchTarget, 1, 25, 1);

  const caps = getPowerCapabilities(state.computeMode);

  if (!caps.iterateDice) {
    state.iterateDice = false;
  }
  if (!caps.iterateRolls) {
    state.iterateRolls = false;
  }

  // Iteration only has meaning when there is more than one step to iterate.
  if (state.diceCount <= 1) {
    state.iterateDice = false;
  }
  if (state.rolls <= 1) {
    state.iterateRolls = false;
  }

  // The two iteration controls are mutually exclusive in the compute engine.
  if (state.iterateDice) state.iterateRolls = false;

  // Success counting only affects the standard engine. A single die rolled
  // once can only produce one success either way.
  if (!caps.successCounting || (state.diceCount <= 1 && state.rolls <= 1)) {
    state.mode = 'single';
  }

  // Hold locked modifiers at the value their disabled checkbox shows.
  for (const { key } of MODIFIERS) {
    const lock = getModifierLock(key, state);
    if (lock) state[key] = lock.value;
  }

  // Depends on the modifiers above, so it must follow them.
  state.matchTarget = resolveMatchTarget(state);

  if (state.diceKey === 'base') {
    state.targets = state.targets.filter((food) => food !== 'nectar');
  }

  if (caps.target && state.targets.length === 0) {
    state.targets = ['seed'];
  }
}

/**
 * Switches power type. A modifier the old type forced on is released first, so
 * it does not linger as if the user had ticked it. The match target is likewise
 * reset for powers that cannot edit it.
 */
export function changeComputeMode(state: ByoState, computeMode: ComputeMode): void {
  for (const { key } of MODIFIERS) {
    if (getModifierLock(key, state)?.value) state[key] = false;
  }
  state.computeMode = computeMode;
  if (!getPowerCapabilities(computeMode).matchTarget) state.matchTarget = 1;
  normalizeState(state);
}

/** Maps the form state onto the BirdConfig shape consumed by the compute engine. */
export function buildByoBirdConfig(state: ByoState): BirdConfig {
  const uniqueMode = isUniqueMode(state.computeMode);

  return {
    name: state.name.trim() || 'Custom Bird Power',
    wingsearchId: state.wingsearchId,
    expansion: state.diceKey === 'oceania' ? 'Oceania' : 'Base',
    computeMode: state.computeMode,
    diceCount: state.diceCount,
    iterateDice: state.iterateDice,
    iterateRolls: state.iterateRolls,
    rolls: state.rolls,
    target: uniqueMode ? '' : state.targets.join(','),
    matchTarget: state.matchTarget,
    oppositeTarget: state.oppositeTarget,
    sumAcrossRolls: state.sumAcrossRolls,
    withholdSuccess: state.withholdSuccess,
    reroll: state.reroll,
    mode: state.mode,
  };
}

/** Resolves the selected dice set to its dice definition. */
function getSelectedDice(diceKey: 'base' | 'oceania'): Dice {
  return diceKey === 'oceania' ? oceaniaExpansionDice : baseGameDice;
}

/** Returns a normalised bird name for case-insensitive comparisons. */
export function normalizeBirdName(name: string): string {
  return name.trim().toLowerCase();
}

/** Finds the index of a saved bird by name, ignoring case and surrounding space. */
export function findNamedBirdIndex(birds: BirdConfig[], name: string): number {
  const needle = normalizeBirdName(name);
  if (!needle) return -1;
  return birds.findIndex((bird) => normalizeBirdName(bird.name) === needle);
}

/** Reports whether a name collides with any bird in the shipped catalog. */
export function hasCatalogName(catalog: BirdConfig[], name: string): boolean {
  return findNamedBirdIndex(catalog, name) !== -1;
}

/** Inserts or overwrites a saved bird by name. */
export function upsertNamedBird(birds: BirdConfig[], bird: BirdConfig): BirdConfig[] {
  const next = birds.slice();
  const index = findNamedBirdIndex(next, bird.name);
  if (index >= 0) {
    next[index] = bird;
  } else {
    next.push(bird);
  }
  return next;
}

/** Removes a saved bird by name, leaving the original array untouched. */
export function removeNamedBird(birds: BirdConfig[], name: string): BirdConfig[] {
  const index = findNamedBirdIndex(birds, name);
  if (index < 0) return birds.slice();
  return birds.filter((_, i) => i !== index);
}

/** Resolves localStorage, returning null when the browser blocks access. */
function getBrowserStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Type guard for records loaded from localStorage. */
function isBirdConfigRecord(value: unknown): value is BirdConfig {
  if (!value || typeof value !== 'object') return false;
  const bird = value as Partial<BirdConfig>;
  return (
    typeof bird.name === 'string' &&
    typeof bird.expansion === 'string' &&
    typeof bird.computeMode === 'string' &&
    COMPUTE_MODE_VALUES.has(bird.computeMode) &&
    typeof bird.diceCount === 'number' &&
    typeof bird.rolls === 'number' &&
    typeof bird.target === 'string' &&
    (bird.mode === 'single' || bird.mode === 'multiple')
  );
}

/** Reads saved custom birds defensively from localStorage. */
export function readSavedBirds(storage: Storage | null = getBrowserStorage()): BirdConfig[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(BYO_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isBirdConfigRecord);
  } catch {
    return [];
  }
}

/** Persists saved custom birds, returning false when storage is unavailable. */
export function writeSavedBirds(
  birds: BirdConfig[],
  storage: Storage | null = getBrowserStorage()
): boolean {
  if (!storage) return false;
  try {
    if (birds.length === 0) {
      storage.removeItem(BYO_STORAGE_KEY);
    } else {
      storage.setItem(BYO_STORAGE_KEY, JSON.stringify(birds));
    }
    return true;
  } catch {
    return false;
  }
}

/** Copies every supported BirdConfig property from a bird into the form state. */
export function loadBirdIntoState(state: ByoState, bird: BirdConfig): void {
  state.name = bird.name;
  state.wingsearchId = bird.wingsearchId ?? 0;
  state.diceKey = bird.expansion.trim().toLowerCase() === 'oceania' ? 'oceania' : 'base';
  state.computeMode = bird.computeMode;
  state.targets = bird.target
    .split(',')
    .map((target) => target.trim())
    .filter((target): target is Food => FOOD_VALUES.has(target));
  state.mode = bird.mode;
  state.diceCount = bird.diceCount;
  state.iterateDice = !!bird.iterateDice;
  state.iterateRolls = !!bird.iterateRolls;
  state.rolls = bird.rolls;
  state.matchTarget = bird.matchTarget ?? 1;
  state.oppositeTarget = !!bird.oppositeTarget;
  state.sumAcrossRolls = !!bird.sumAcrossRolls;
  // Catalog match-X birds omit the flag because withholding is inherent to
  // their model; explicit custom-bird values are preserved as entered.
  state.withholdSuccess =
    typeof bird.withholdSuccess === 'boolean'
      ? bird.withholdSuccess
      : bird.computeMode === 'match-x-within-y' && (bird.rolls ?? 1) > 1;
  state.reroll = !!bird.reroll;

  normalizeState(state);
}

export interface ComboboxEntry {
  bird: BirdConfig;
  label: string;
  saved: boolean;
}

export interface ComboboxGroup {
  mode: ComputeMode;
  label: string;
  entries: ComboboxEntry[];
}

/** Builds the loadable-bird entries, marking saved custom birds with a "+ " prefix. */
export function buildLoadEntries(
  savedBirds: BirdConfig[],
  catalogBirds: BirdConfig[]
): ComboboxEntry[] {
  return [
    ...savedBirds.map((bird) => ({ bird, label: `+ ${bird.name}`, saved: true })),
    ...catalogBirds.map((bird) => ({ bird, label: bird.name, saved: false })),
  ];
}

/** Filters entries by bird name only so power-type labels are never searched. */
export function filterLoadEntries(entries: ComboboxEntry[], query: string): ComboboxEntry[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return entries;
  return entries.filter((entry) => entry.bird.name.toLowerCase().includes(needle));
}

/** Groups entries by power type in dropdown order, alphabetising within each group. */
export function groupLoadEntries(entries: ComboboxEntry[]): ComboboxGroup[] {
  return COMPUTE_MODES.map((mode) => ({
    mode: mode.value,
    label: mode.label,
    entries: entries
      .filter((entry) => entry.bird.computeMode === mode.value)
      .sort((a, b) => a.bird.name.localeCompare(b.bird.name)),
  })).filter((group) => group.entries.length > 0);
}

/*
Builds a typable combobox. Birds are grouped under disabled power-type options,
in the same order as the Power Type dropdown, with saved custom birds prefixed
by "+ ". Returns the input so the caller can clear a stale loaded name.
*/
function buildLoadCombobox(
  container: HTMLElement,
  savedBirds: BirdConfig[],
  catalogBirds: BirdConfig[],
  loadedName: string,
  onSelect: (bird: BirdConfig, saved: boolean) => void
): HTMLInputElement {
  const entries: ComboboxEntry[] = buildLoadEntries(savedBirds, catalogBirds);

  const field = document.createElement('div');
  field.className = 'form-field byo-load-field';

  const label = document.createElement('label');
  label.className = 'form-label';
  label.htmlFor = 'byo-load-bird';
  label.textContent = 'Load an existing bird power';
  field.appendChild(label);

  const wrapper = document.createElement('div');
  wrapper.className = 'combobox';

  const input = document.createElement('input');
  input.id = 'byo-load-bird';
  input.type = 'text';
  input.className = 'form-input';
  input.placeholder = 'Search saved or existing birds...';
  input.autocomplete = 'off';
  input.value = loadedName;
  wrapper.appendChild(input);

  const list = document.createElement('div');
  list.className = 'combobox-list';
  list.style.display = 'none';
  wrapper.appendChild(list);

  // A prefilled loaded name is a label, not a search, so it must not narrow the
  // list until the user types.
  let query = '';

  const getFilteredGroups = (): ComboboxGroup[] =>
    groupLoadEntries(filterLoadEntries(entries, query));

  const chooseEntry = (entry: ComboboxEntry): void => {
    list.style.display = 'none';
    onSelect(entry.bird, entry.saved);
  };

  const renderList = (): void => {
    list.innerHTML = '';
    const groups = getFilteredGroups();

    if (groups.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'combobox-empty';
      empty.textContent = 'No matching birds';
      list.appendChild(empty);
      return;
    }

    groups.forEach((group) => {
      const groupLabel = document.createElement('button');
      groupLabel.type = 'button';
      groupLabel.className = 'combobox-group-label';
      groupLabel.disabled = true;
      groupLabel.textContent = `--${group.label}--`;
      list.appendChild(groupLabel);

      group.entries.forEach((entry) => {
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'combobox-option';
        option.textContent = entry.label;
        option.addEventListener('mousedown', (event) => event.preventDefault());
        option.addEventListener('click', () => chooseEntry(entry));
        list.appendChild(option);
      });
    });
  };

  const showList = (): void => {
    renderList();
    list.style.display = 'block';
  };

  input.addEventListener('focus', () => {
    // Select the loaded name so typing replaces it with a fresh search.
    input.select();
    showList();
  });
  input.addEventListener('click', showList);
  input.addEventListener('input', () => {
    query = input.value;
    showList();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      list.style.display = 'none';
      input.blur();
      return;
    }
    if (event.key === 'Enter') {
      const [firstGroup] = getFilteredGroups();
      const first = firstGroup?.entries[0];
      if (first) {
        event.preventDefault();
        chooseEntry(first);
      }
    }
  });
  input.addEventListener('blur', () => {
    window.setTimeout(() => {
      list.style.display = 'none';
    }, 120);
  });

  field.appendChild(wrapper);
  container.appendChild(field);
  return input;
}

/**
 * Pairs a field label with its help button. The button sits beside the label,
 * not inside it, so clicking the label text does not open the tooltip.
 */
function buildLabelWithTooltip(label: HTMLLabelElement, tooltip: string): HTMLElement {
  const row = document.createElement('div');
  row.className = 'form-label-row';
  row.appendChild(label);
  row.appendChild(createTooltipBtn(tooltip, true));
  return row;
}

/** Builds the divider separating the load box from the manual configuration. */
function buildOrDivider(): HTMLElement {
  const divider = document.createElement('div');
  divider.className = 'or-divider';
  divider.textContent = 'or build your own';
  return divider;
}

/** Renders the BYO form and its live bird-card output into the page content. */
export function renderByoContent(pageContent: HTMLElement, birds: BirdConfig[] = []): void {
  const state: ByoState = {
    name: '',
    wingsearchId: 0,
    diceKey: 'base',
    computeMode: 'reset-the-birdfeeder',
    targets: ['seed'],
    mode: 'single',
    diceCount: 3,
    iterateDice: false,
    rolls: 1,
    iterateRolls: false,
    matchTarget: 1,
    oppositeTarget: false,
    sumAcrossRolls: false,
    withholdSuccess: false,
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

  // A config loaded from the catalog or saved birds keeps its name only until
  // the first edit, so edits cannot accidentally overwrite the source bird.
  let loadedConfig = false;

  const markConfigEdited = (): boolean => {
    if (!loadedConfig) return false;
    loadedConfig = false;
    state.name = '';
    state.wingsearchId = 0;
    return true;
  };

  const renderOutput = (): void => {
    outputContainer.innerHTML = '';
    const bird = buildByoBirdConfig(state);
    const dice = getSelectedDice(state.diceKey);
    const results = computeBird(bird, dice);
    renderBirdCard(outputContainer, bird, results, { showTopBtn: false });
  };

  const renderControls = (): void => {
    formCard.innerHTML = '';

    const savedBirds = readSavedBirds();
    const isUnique = isUniqueMode(state.computeMode);
    const caps = getPowerCapabilities(state.computeMode);

    const loadedName = loadedConfig ? state.name : '';
    const loadInput = buildLoadCombobox(formCard, savedBirds, birds, loadedName, (bird, saved) => {
      loadedConfig = true;
      loadBirdIntoState(state, bird);
      // Saved custom birds never link to the catalog bird search page.
      if (saved) state.wingsearchId = 0;
      renderControls();
      renderOutput();
    });

    formCard.appendChild(buildOrDivider());

    // Dice Set & Power Type row
    const topGrid = document.createElement('div');
    topGrid.className = 'form-grid';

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
        markConfigEdited();
        state.diceKey = key;
        normalizeState(state);
        renderControls();
        renderOutput();
      };
      diceToggle.appendChild(btn);
    });
    diceField.appendChild(diceToggle);
    topGrid.appendChild(diceField);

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
      markConfigEdited();
      changeComputeMode(state, powerSelect.value as ComputeMode);
      renderControls();
      renderOutput();
    };
    powerField.appendChild(powerLabel);
    powerField.appendChild(powerSelect);
    topGrid.appendChild(powerField);
    formCard.appendChild(topGrid);

    // Success Counting
    const countingField = document.createElement('div');
    countingField.className = 'form-field';
    const countingLabel = document.createElement('label');
    countingLabel.className = 'form-label';
    countingLabel.textContent = 'Success Counting';
    countingField.appendChild(buildLabelWithTooltip(countingLabel, FIELD_TOOLTIPS.successCounting));
    const countingToggle = document.createElement('div');
    countingToggle.className = 'segmented-group';
    (
      [
        { value: 'single', label: 'Single success' },
        { value: 'multiple', label: 'Multiple successes' },
      ] as const
    ).forEach((opt) => {
      const multipleImpossible =
        opt.value === 'multiple' && state.diceCount <= 1 && state.rolls <= 1;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `segmented-btn${state.mode === opt.value ? ' is-active' : ''}`;
      btn.textContent = opt.label;
      btn.disabled = !caps.successCounting || multipleImpossible;
      if (!caps.successCounting) {
        btn.title = 'Success counting is only available for roll-based powers.';
      } else if (multipleImpossible) {
        btn.title = 'Multiple successes need more than one die or more than one roll.';
      }
      btn.onclick = () => {
        if (btn.disabled) return;
        markConfigEdited();
        state.mode = opt.value;
        normalizeState(state);
        renderControls();
        renderOutput();
      };
      countingToggle.appendChild(btn);
    });
    countingField.appendChild(countingToggle);
    formCard.appendChild(countingField);

    // Target(s)
    if (!isUnique) {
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
          markConfigEdited();
          if (cb.checked) {
            if (!state.targets.includes(food)) state.targets.push(food);
          } else {
            state.targets = state.targets.filter((target) => target !== food);
          }
          normalizeState(state);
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
        markConfigEdited();
        state.diceCount = n;
        normalizeState(state);
        renderControls();
        renderOutput();
      };
      diceCountToggle.appendChild(btn);
    }
    diceCountField.appendChild(diceCountToggle);

    if (caps.iterateDice) {
      const iterateDiceDisabled = state.diceCount <= 1;
      const iterDiceLabel = document.createElement('label');
      iterDiceLabel.className = `checkbox-inline${iterateDiceDisabled ? ' is-disabled' : ''}`;
      if (iterateDiceDisabled) {
        iterDiceLabel.title = 'Iteration needs more than one die.';
      }
      const iterDiceCb = document.createElement('input');
      iterDiceCb.type = 'checkbox';
      iterDiceCb.checked = state.iterateDice;
      iterDiceCb.disabled = iterateDiceDisabled;
      iterDiceCb.onchange = () => {
        if (iterateDiceDisabled) return;
        markConfigEdited();
        state.iterateDice = iterDiceCb.checked;
        if (state.iterateDice) state.iterateRolls = false;
        normalizeState(state);
        renderControls();
        renderOutput();
      };
      iterDiceLabel.appendChild(iterDiceCb);
      iterDiceLabel.appendChild(document.createTextNode(`Iterate 1–${state.diceCount} dice`));
      iterDiceLabel.appendChild(createTooltipBtn(FIELD_TOOLTIPS.iterateDice, true));
      diceCountField.appendChild(iterDiceLabel);
    }
    paramsGrid.appendChild(diceCountField);

    const showRolls = caps.rolls;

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
          markConfigEdited();
          state.rolls = r;
          normalizeState(state);
          renderControls();
          renderOutput();
        };
        rollsToggle.appendChild(btn);
      }
      rollsField.appendChild(rollsToggle);

      if (caps.iterateRolls) {
        const iterateRollsDisabled = state.rolls <= 1;
        const iterRollsLabel = document.createElement('label');
        iterRollsLabel.className = `checkbox-inline${iterateRollsDisabled ? ' is-disabled' : ''}`;
        if (iterateRollsDisabled) {
          iterRollsLabel.title = 'Iteration needs more than one roll.';
        }
        const iterRollsCb = document.createElement('input');
        iterRollsCb.type = 'checkbox';
        iterRollsCb.checked = state.iterateRolls;
        iterRollsCb.disabled = iterateRollsDisabled;
        iterRollsCb.onchange = () => {
          if (iterateRollsDisabled) return;
          markConfigEdited();
          state.iterateRolls = iterRollsCb.checked;
          if (state.iterateRolls) state.iterateDice = false;
          normalizeState(state);
          renderControls();
          renderOutput();
        };
        iterRollsLabel.appendChild(iterRollsCb);
        iterRollsLabel.appendChild(document.createTextNode(`Iterate 1–${state.rolls} rolls`));
        iterRollsLabel.appendChild(createTooltipBtn(FIELD_TOOLTIPS.iterateRolls, true));
        rollsField.appendChild(iterRollsLabel);
      }
      paramsGrid.appendChild(rollsField);
    }

    if (!isUnique) {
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
      matchInput.disabled = !caps.matchTarget;
      if (matchInput.disabled) {
        matchInput.title = 'Match target can only be edited for Match X within Y rolls.';
      }
      matchInput.oninput = () => {
        const parsed = parseInt(matchInput.value, 10);
        if (!Number.isNaN(parsed) && parsed >= 1) {
          const nameCleared = markConfigEdited();
          state.matchTarget = parsed;
          if (nameCleared) {
            nameInput.value = '';
            loadInput.value = '';
            refreshSaveControls();
          }
          renderOutput();
        }
      };
      matchField.appendChild(buildLabelWithTooltip(matchLabel, FIELD_TOOLTIPS.matchTarget));
      matchField.appendChild(matchInput);
      paramsGrid.appendChild(matchField);
    }

    formCard.appendChild(paramsGrid);

    // Advanced Modifiers
    const advField = document.createElement('div');
    advField.className = 'form-field';
    const advLabel = document.createElement('label');
    advLabel.className = 'form-label';
    advLabel.textContent = 'Advanced Modifiers';
    advField.appendChild(advLabel);

    const advGrid = document.createElement('div');
    advGrid.className = 'adv-grid';

    MODIFIERS.forEach(({ key, label, description }) => {
      const lock = getModifierLock(key, state);
      const disabled = lock !== null;

      const lbl = document.createElement('label');
      lbl.className = `checkbox-inline${disabled ? ' is-disabled' : ''}`;
      if (lock) {
        lbl.title = lock.reason;
      }

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = state[key];
      cb.disabled = disabled;
      cb.onchange = () => {
        if (disabled) return;
        markConfigEdited();
        state[key] = cb.checked;
        normalizeState(state);
        renderControls();
        renderOutput();
      };

      lbl.appendChild(cb);
      lbl.appendChild(document.createTextNode(label));
      lbl.appendChild(createTooltipBtn(description, true, 'i'));
      advGrid.appendChild(lbl);
    });

    advField.appendChild(advGrid);
    formCard.appendChild(advField);

    // Save as custom bird
    const saveSection = document.createElement('div');
    saveSection.className = 'form-field save-section';

    const nameLabel = document.createElement('label');
    nameLabel.className = 'form-label';
    nameLabel.htmlFor = 'byo-name';
    nameLabel.textContent = 'Save as custom bird';
    const nameInput = document.createElement('input');
    nameInput.id = 'byo-name';
    nameInput.type = 'text';
    nameInput.className = 'form-input';
    nameInput.placeholder = 'Enter custom bird name here';
    nameInput.value = state.name;
    saveSection.appendChild(nameLabel);
    saveSection.appendChild(nameInput);

    const saveRow = document.createElement('div');
    saveRow.className = 'save-row';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'secondary-btn';
    saveBtn.textContent = 'Save';

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'danger-btn';
    deleteBtn.textContent = 'Delete';

    const saveHint = document.createElement('p');
    saveHint.className = 'form-hint';

    const refreshSaveControls = (): void => {
      const trimmed = state.name.trim();
      const catalogCollision = hasCatalogName(birds, trimmed);
      const savedIndex = findNamedBirdIndex(savedBirds, trimmed);
      const canSave = trimmed.length > 0 && !catalogCollision;
      const canDelete = trimmed.length > 0 && !catalogCollision && savedIndex >= 0;

      saveBtn.disabled = !canSave;
      deleteBtn.disabled = !canDelete;
      saveBtn.title = canSave
        ? 'Save this configuration in this browser'
        : 'Enter a unique custom bird name to save';
      deleteBtn.title = canDelete
        ? 'Delete this saved custom bird'
        : 'Only saved custom birds can be deleted';

      if (catalogCollision) {
        saveHint.textContent = 'This name matches an existing bird. Choose a different name to save.';
      } else if (trimmed.length === 0) {
        saveHint.textContent = 'Enter a custom bird name to save this configuration.';
      } else if (savedIndex >= 0) {
        saveHint.textContent = 'Saving will overwrite the existing custom bird with this name.';
      } else {
        saveHint.textContent = 'Saved custom birds are stored in this browser.';
      }
    };

    nameInput.oninput = () => {
      // Naming the loaded configuration is how a user adopts it as their own,
      // so later config edits must not clear the typed name.
      loadedConfig = false;
      loadInput.value = '';
      state.name = nameInput.value;
      state.wingsearchId = 0;
      refreshSaveControls();
      renderOutput();
    };

    saveBtn.onclick = () => {
      const config = buildByoBirdConfig(state);
      if (writeSavedBirds(upsertNamedBird(savedBirds, config))) {
        renderControls();
        renderOutput();
      } else {
        saveHint.textContent = 'Could not save to browser storage.';
      }
    };

    deleteBtn.onclick = () => {
      if (writeSavedBirds(removeNamedBird(savedBirds, state.name))) {
        // The source bird is gone, so the load box must stop showing it.
        loadedConfig = false;
        renderControls();
        renderOutput();
      } else {
        saveHint.textContent = 'Could not update browser storage.';
      }
    };

    refreshSaveControls();

    saveRow.appendChild(saveBtn);
    saveRow.appendChild(deleteBtn);
    saveSection.appendChild(saveRow);
    saveSection.appendChild(saveHint);
    formCard.appendChild(saveSection);
  };

  renderControls();
  renderOutput();
}
