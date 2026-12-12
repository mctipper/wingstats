let _tooltipEl: HTMLDivElement | null = null;

function getTooltipEl(): HTMLDivElement {
  if (!_tooltipEl) {
    _tooltipEl = document.createElement('div');
    _tooltipEl.className = 'tooltip-popup';
    _tooltipEl.style.display = 'none';
    document.body.appendChild(_tooltipEl);
    document.addEventListener('click', () => {
      if (_tooltipEl) _tooltipEl.style.display = 'none';
    });
  }
  return _tooltipEl;
}

export function attachHoverTooltip(el: HTMLElement, tooltip: string): void {
  el.addEventListener('mouseenter', () => {
    const tip = getTooltipEl();
    tip.textContent = tooltip;
    tip.style.display = 'block';
    const rect = el.getBoundingClientRect();
    const left = Math.min(rect.left, window.innerWidth - 260);
    tip.style.left = `${left + window.scrollX}px`;
    tip.style.top = `${rect.bottom + 8 + window.scrollY}px`;
  });
  el.addEventListener('mouseleave', () => {
    if (_tooltipEl) _tooltipEl.style.display = 'none';
  });
}

export function createTooltipBtn(tooltip: string, small = false): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '?';
  btn.title = tooltip;
  btn.className = `tooltip-btn ${small ? 'tooltip-btn--sm' : 'tooltip-btn--md'}`;
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const tip = getTooltipEl();
    tip.textContent = tooltip;
    tip.style.display = 'block';
    const rect = btn.getBoundingClientRect();
    const left = Math.min(rect.left, window.innerWidth - 260);
    tip.style.left = `${left + window.scrollX}px`;
    tip.style.top = `${rect.bottom + 8 + window.scrollY}px`;
  });
  return btn;
}
