export const fields = {
  blur: [0, 40, 'px'],
  'nested-blur': [0, 16, 'px', 0.5],
  brightness: [0.5, 2, '', 0.01],
  saturation: [0, 300, '%'],
  edge: [0, 100, '%'],
};
for (const theme of ['light', 'dark']) {
  for (const stop of ['top', 'mid', 'low', 'bottom']) {
    fields[`${theme}-${stop}`] = [0, 100, '%'];
  }
}

// Range, unit, step, label and starting value for an opt-in override.
export const groups = {
  'Borders & corners': {
    'radius-card': [0, 40, 'px', 1, 'Card radius', 24],
    'radius-input': [0, 40, 'px', 1, 'Field radius', 14],
    'btn-radius-sm': [0, 40, 'px', 1, 'Small button radius', 12],
    'radius-btn': [0, 40, 'px', 1, 'Button radius', 16],
    'card-border': [0, 4, 'px', .5, 'Card border width', 1.5],
    'border-medium': [0, 100, '%', 1, 'Border opacity', 30],
  },
  Reflections: {
    'gloss-card': [0, 100, '%', 1, 'Top gloss', 60],
    'inset-strong': [0, 100, '%', 1, 'Strong highlight', 25],
    'inset-subtle': [0, 100, '%', 1, 'Subtle highlight', 10],
    'inset-milk': [0, 100, '%', 1, 'Thumb highlight', 40],
  },
  Shadows: {
    'shadow-depth': [0, 24, 'px', 1, 'Card depth', 8],
    'shadow-blur': [0, 64, 'px', 1, 'Card softness', 32],
    'shadow-spread': [-8, 12, 'px', 1, 'Card spread', 0],
    'shadow-opacity': [0, 100, '%', 1, 'Card shadow opacity', 18],
    'shadow-btn': [0, 100, '%', 1, 'Button shadow', 12],
    'shadow-glow': [0, 100, '%', 1, 'White glow', 8],
  },
  Controls: {
    'btn-tint-alpha': [0, 100, '%', 1, 'Button tint alpha', 25],
    'btn-height-sm': [32, 56, 'px', 1, 'Small button height', 44],
    'btn-height': [36, 72, 'px', 1, 'Button height', 56],
    'control-height': [36, 72, 'px', 1, 'Field height', 52],
    'check-size': [18, 32, 'px', 1, 'Checkbox size', 24],
    'toggle-width': [44, 68, 'px', 1, 'Switch width', 52],
  },
  Typography: {
    'font-size-sm': [12, 18, 'px', 1, 'Small text', 14],
    'font-size-base': [14, 22, 'px', 1, 'Body text', 15],
    'font-size-btn': [14, 22, 'px', 1, 'Button text', 16],
    'font-weight-medium': [400, 800, '', 100, 'Medium weight', 500],
    'font-weight-semibold': [400, 900, '', 100, 'Semibold weight', 600],
  },
  Spacing: {
    'space-sm': [4, 20, 'px', 1, 'Small gap', 12],
    'space-md': [8, 28, 'px', 1, 'Medium gap', 16],
    'space-xl': [12, 36, 'px', 1, 'Card side padding', 24],
    'btn-padding-x-sm': [4, 28, 'px', 1, 'Small button padding', 24],
  },
  Motion: {
    transition: [0, 900, 'ms', 10, 'Duration', 250],
    'transition-fast': [0, 900, 'ms', 10, 'Fast duration', 150],
    easing: [0, 0, '', 1, 'Easing', 'ease'],
  },
  Focus: {
    'shadow-focus': [2, 5, 'px', 1, 'Ring width', 2],
    'focus-ring': [0, 0, '', 1, 'Ring colour', '#00618c'],
  },
};
export const advanced = Object.assign({}, ...Object.values(groups));
export const easings = ['ease', 'linear', 'ease-in', 'ease-out', 'ease-in-out'];

export function validValue(key, value) {
  if (key === 'easing') return easings.includes(value);
  if (key === 'focus-ring') return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
  const [min, max, , step = 1] = fields[key] ?? advanced[key];
  if (!Number.isFinite(value) || value < min || value > max) return false;
  const increments = (value - min) / step;
  return Math.abs(increments - Math.round(increments)) < 1e-8;
}

// Only validated manifest values reach this renderer, shared by preview and build.
export function overrideCSS(values, lock = false) {
  const rules = [];
  const effects = [];
  const motion = [];
  const scope = '[data-glasskit-preset]';
  const dark = 'var(--glasskit-preset-dark, 0)';
  const tone = 'calc(255 * ' + dark + ')';
  const white = opacity => 'rgb(255 255 255 / ' + opacity + '%)';
  const formats = {
    'border-medium': n => 'rgb(' + [tone, tone, tone].join(' ') + ' / ' + n + '%)',
    'gloss-card': n => 'linear-gradient(90deg, transparent, ' + white(n) + ', transparent)',
    'inset-strong': n => 'inset 0 1px 2px ' + white(n),
    'inset-subtle': n => 'inset 0 1px 1px ' + white(n),
    'inset-milk': n => `inset 0 2px 2px ${white(n)}, inset 0 -4px 5px rgb(0 64 96 / ${n * .45}%), 0 0 0 2px ${white(n)}, 0 0 8px ${white(n)}`,
    'shadow-btn': n => '0 4px 16px rgb(0 0 0 / ' + n + '%)',
    'shadow-glow': n => '0 2px 12px ' + white(n) + ', 0 4px 16px rgb(0 0 0 / 15%)',
  };
  const shadow = ['shadow-depth', 'shadow-blur', 'shadow-spread', 'shadow-opacity'];
  for (const [key, [, , unit]] of Object.entries(advanced)) {
    if (!Object.hasOwn(values, key) || shadow.includes(key) || key === 'card-border' || key === 'shadow-focus' ||
        key === 'easing' || key.startsWith('transition')) continue;
    const value = formats[key]?.(values[key]) ?? values[key] + unit;
    const target = formats[key] || key === 'focus-ring' ? effects : rules;
    const property = key === 'inset-milk' ? '--glasskit-thumb-light' : '--gl-' + key;
    target.push('  ' + property + ': ' + value + ';');
  }
  if (values['focus-ring'] || values['shadow-focus']) {
    effects.push('  --gl-shadow-focus: 0 0 0 ' + (values['shadow-focus'] ?? 2) + 'px var(--gl-focus-ring);');
  }
  if (values['shadow-focus']) rules.push('  --glasskit-preset-focus-width: ' + values['shadow-focus'] + 'px;');
  if (shadow.some(key => Object.hasOwn(values, key))) {
    const defaults = [`calc(4px + 4px * ${dark})`, `calc(20px + 12px * ${dark})`, '0px', `calc(6% + 12% * ${dark})`];
    const [y, blur, spread, opacity] = shadow.map((key, i) =>
      values[key] == null ? defaults[i] : values[key] + advanced[key][2]);
    effects.push(`  --gl-shadow-card: 0 ${y} ${blur} ${spread} rgb(0 0 0 / ${opacity});`);
  }
  for (const key of ['transition', 'transition-fast']) {
    if (values[key] != null || values.easing) {
      motion.push('  --gl-' + key + ': all ' + (values[key] ?? advanced[key][5]) + 'ms ' + (values.easing ?? 'ease') + ';');
    }
  }
  // Inherited declarations alone cannot beat a variable set on the control itself.
  const targets = lock ? `:where(${scope}, ${scope} *)` : scope;
  const block = (lines, selector = targets) => lines.length ? '\n' + selector + ' {\n' + lines.join('\n') + '\n}\n' : '';
  // Leave GlassKit's error colour in control while locking the normal focus token.
  function effectBlock(lines, selector) {
    const ring = lines.filter(line => line.startsWith('  --gl-focus-ring:'));
    if (!lock || !ring.length) return block(lines, selector);
    return block(lines.filter(line => !ring.includes(line)), selector) +
      block(ring, selector + ':not(.glass-input--error:focus)');
  }
  let css = block(rules);
  if (effects.length || values['card-border'] != null) {
    const glass = lock ? targets + ':where(:not([data-surface="solid"], [data-surface="solid"] *))' : scope;
    css += '\n@media (forced-colors: none) {\n' + effectBlock(effects, glass);
    if (values['border-medium'] != null) {
      const edges = scope + ' :where(.glass-input, .glass-textarea, .glass-select, .glass-pill.glasskit-theme-switch, .glasskit-tabs, .glasskit-tabs > [role=tab], .glass-toggle__track, .glasskit-sliders .glass-range, .glasskit-colour-dialog .glass-range):where(:not([data-surface="solid"], [data-surface="solid"] *))';
      // White edges have higher contrast on dark glass. Scale the selected opacity (40% becomes 25%).
      const alpha = `calc(${values['border-medium']}% * (1 - 0.375 * ${dark}))`;
      css += block([
        `  --gl-border-medium: rgb(255 255 255 / ${alpha});`,
        '  --gl-border-warm: var(--gl-border-medium);',
        '  --gl-range-track-border: var(--gl-border-medium);',
      ], edges);
    }
    if (values['inset-milk'] != null) {
      css += scope + ' :is(.glass-toggle__thumb, .glass-range) { --gl-inset-milk: var(--glasskit-thumb-light, inset 0 0 transparent); }\n';
    }
    if (values['card-border'] != null) css += scope + ' .glass-card { border-width: ' + values['card-border'] + 'px; }\n';
    // An unknown media feature can fail even when negated in WebKit.
    // Nested scopes inherit GlassKit's reduced-transparency rules from the root.
    if (effects.length) {
      const inherit = effects.map(line => line.split(':')[0] + ': inherit;');
      css += '@media (prefers-reduced-transparency: reduce) {\n' + effectBlock(inherit, targets + ':not(:root)') + '}\n';
    }
    css += '}\n';
  }
  if (motion.length) css += '\n@media (prefers-reduced-motion: no-preference) {' + block(motion) + '}\n';
  return css;
}
