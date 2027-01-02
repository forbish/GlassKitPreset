export function mountTabs(options, label, onSelect = () => {}) {
  if (!options.id) throw new TypeError('A tab group needs a unique id');
  const tabs = document.createElement('div');
  tabs.className = 'glass-tab-bar glasskit-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', label);
  options.prepend(tabs);
  const items = [];
  const panels = new Map();
  function select(tab) {
    if (!panels.has(tab) || tab.hidden || tab.disabled) return;
    for (const item of items) {
      const active = item === tab;
      item.tabIndex = active ? 0 : -1;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-selected', active);
      panels.get(item).hidden = !active;
    }
    onSelect(tab);
    const bar = tabs.getBoundingClientRect();
    const item = tab.getBoundingClientRect();
    if (item.left < bar.left) tabs.scrollLeft += item.left - bar.left;
    else if (item.right > bar.right) tabs.scrollLeft += item.right - bar.right;
  }
  function addTab(heading, panel) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'glass-tab-bar__item';
    tab.id = options.id + '-tab-' + items.length;
    tab.setAttribute('role', 'tab');
    tab.textContent = heading;
    tab.addEventListener('click', () => select(tab));
    tabs.append(tab);
    items.push(tab);
    panels.set(tab, panel);
    panel.id ||= tab.id + '-panel';
    panel.setAttribute('role', 'tabpanel');
    panel.dataset.glasskitPanel = '';
    panel.setAttribute('aria-labelledby', tab.id);
    tab.setAttribute('aria-controls', panel.id);
    panel.hidden = true;
    tab.tabIndex = -1;
    tab.setAttribute('aria-selected', 'false');
    return tab;
  }
  tabs.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const visible = items.filter(item => !item.hidden && !item.disabled);
    const i = visible.indexOf(event.target);
    const next = { ArrowLeft: visible.at(i - 1), ArrowRight: visible[(i + 1) % visible.length],
      Home: visible[0], End: visible.at(-1) }[event.key];
    if (!visible.includes(next)) return;
    event.preventDefault();
    select(next);
    next.focus();
  });
  return { tabs, items, addTab, select };
}

export function paintColour(colour) {
  colour.textContent = colour.value;
  colour.style.setProperty('--chip', colour.value);
}

export function mountColourPicker(colour, label) {
  if (!/^#[0-9a-f]{6}$/i.test(colour.value)) throw new TypeError('Expected a #rrggbb colour');
  const dialog = document.createElement('dialog');
  colour.type = 'button';
  colour.classList.add('glasskit-colour', 'glass-btn', 'glass-btn--sm', 'glass-card--glow');
  colour.setAttribute('aria-haspopup', 'dialog');
  if (!colour.hasAttribute('aria-label')) colour.setAttribute('aria-label', label);
  paintColour(colour);
  function commit(value) {
    colour.value = value;
    paintColour(colour);
    colour.dispatchEvent(new Event('input', { bubbles: true }));
    colour.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (!dialog.showModal) {
    const native = document.createElement('input');
    native.type = 'color';
    native.hidden = true;
    colour.after(native);
    colour.removeAttribute('aria-haspopup');
    colour.addEventListener('click', () => {
      native.value = colour.value;
      native.click();
    });
    native.addEventListener('change', () => {
      commit(native.value);
      colour.focus();
    });
    return;
  }
  // Focus colour editor adapted from Dynamic Backgrounds' MIT-licensed gallery.
  dialog.className = 'glasskit-colour-dialog glass-card glass-card--glow';
  dialog.setAttribute('aria-label', label);
  dialog.innerHTML = `
    <form method="dialog">
      <h2></h2>
      <label class="glasskit-colour-code">Hex <input class="glass-input" pattern="#?[0-9a-fA-F]{6}" maxlength="7" required autocomplete="off" spellcheck="false" autofocus></label>
      <label>Hue <span aria-hidden="true"></span><input class="glass-range" type="range" max="360"></label>
      <label>Saturation <span aria-hidden="true"></span><input class="glass-range" type="range"></label>
      <label>Lightness <span aria-hidden="true"></span><input class="glass-range" type="range"></label>
      <footer>
        <button type="button" class="glass-btn glass-btn--sm glass-card--glow">Cancel</button>
        <button class="glass-btn glass-btn--sm glass-card--glow" value="done">Done</button>
      </footer>
    </form>`;
  dialog.querySelector('h2').textContent = label;
  const code = dialog.querySelector('input[pattern]');
  const channels = [...dialog.querySelectorAll('input[type=range]')];
  let previewing = false;
  function preview(value, cancelled = false) {
    previewing = !cancelled;
    colour.dispatchEvent(new CustomEvent('glasskit-preview', {
      bubbles: true, detail: { value: value.toLowerCase(), cancelled },
    }));
  }
  function paint(hex) {
    dialog.style.setProperty('--chip', hex);
    const [h, s] = channels.map(input => input.value);
    dialog.style.setProperty('--hue', h);
    dialog.style.setProperty('--sat', s + '%');
    channels.forEach((input, i) => {
      input.previousElementSibling.textContent = input.value + (i ? '%' : '°');
    });
    if (dialog.open) preview(hex);
  }
  function readHex() {
    if (!code.validity.valid) return;
    const hex = '#' + code.value.slice(-6);
    const [r, g, b] = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255);
    const high = Math.max(r, g, b);
    const low = Math.min(r, g, b);
    const delta = high - low;
    const l = (high + low) / 2;
    const h = !delta ? 0 : high === r ? (g - b) / delta :
      high === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
    const s = delta ? delta / (1 - Math.abs(2 * l - 1)) : 0;
    channels[0].value = Math.round((h * 60 + 360) % 360);
    channels[1].value = Math.round(s * 100);
    channels[2].value = Math.round(l * 100);
    paint(hex);
  }
  const scope = document.createElement('div');
  colour.addEventListener('click', () => {
    // A new open can precede the queued close event from a cancelled edit.
    if (previewing) preview(colour.value, true);
    colour.focus();
    code.value = colour.value;
    readHex();
    const host = colour.closest('[data-theme], [data-glasskit-preset]');
    const form = colour.closest('form');
    if (form && form.contains(host)) {
      // Keep the dialog's form separate while preserving the trigger's local palette.
      for (const name of ['data-glasskit-preset', 'data-theme', 'data-surface']) {
        const value = colour.closest('[' + name + ']')?.getAttribute(name);
        if (value == null) scope.removeAttribute(name);
        else scope.setAttribute(name, value);
      }
      const style = getComputedStyle(colour);
      for (const name of ['--glasskit-preset-tint', '--gl-color-accent']) {
        scope.style.setProperty(name, style.getPropertyValue(name));
      }
      form.after(scope);
      scope.append(dialog);
    } else (host && host !== document.documentElement ? host : document.body).append(dialog);
    dialog.showModal();
    code.select();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    dialog.remove();
    scope.remove();
    if (previewing) preview(colour.value, true);
  });
  code.addEventListener('input', readHex);
  for (const channel of channels) channel.addEventListener('input', () => {
    const [h, s, l] = channels.map(input => input.valueAsNumber);
    const mid = l / 100;
    const amplitude = s / 100 * Math.min(mid, 1 - mid);
    code.value = '#' + [0, 8, 4].map(offset => {
      const k = (offset + h / 30) % 12;
      const value = mid - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(value * 255).toString(16).padStart(2, '0');
    }).join('');
    paint(code.value);
  });
  dialog.querySelector('button[type=button]').addEventListener('click', () => dialog.close());
  dialog.querySelector('form').addEventListener('submit', () => {
    previewing = false;
    commit('#' + code.value.slice(-6).toLowerCase());
  });
}
