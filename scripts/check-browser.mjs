import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { advanced, fields, groups, overrideCSS } from '../showcase/fields.mjs';
import { checkFile } from './check-file.mjs';
import { checkPickerPreview } from './check-picker-preview.mjs';
import { compilePreset } from './preset.mjs';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core');
const css = process.argv[2];
const previewUrl = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173/';
const assetPath = path => new URL(path, previewUrl).pathname;
const defaults = JSON.parse(await readFile(new URL('../preset.json', import.meta.url), 'utf8'));
const sameBlur = async (surface, blur) => assert.ok((await filter(surface)).startsWith(`blur(${blur}px)`));
const filter = element => element.evaluate(node => getComputedStyle(node).backdropFilter || getComputedStyle(node).webkitBackdropFilter);
const alpha = (surface, stop) => surface.evaluate((node, stop) => {
  const context = node.ownerDocument.createElement('canvas').getContext('2d');
  context.fillStyle = getComputedStyle(node).getPropertyValue(`--gl-card-glow-${stop}`);
  context.fillRect(0, 0, 1, 1);
  return Math.round(context.getImageData(0, 0, 1, 1).data[3] * 100 / 255);
}, stop);
const brightness = async (surface, mode) => {
  const factor = mode === 'dark' ? 0.67 : 1;
  const value = Number((await filter(surface)).match(/brightness\(([^)]+)/)?.[1]);
  assert.ok(Math.abs(value - defaults.brightness * factor) < 1e-5);
};
async function checkFields(page) {
  const names = await page.locator('#tuning input[type=range]:not(#advanced-groups *)').evaluateAll(inputs =>
    inputs.flatMap(input => input.hasAttribute('data-stop') ? ['light-' + input.id, 'dark-' + input.id] : [input.id]));
  assert.deepEqual(names.sort(), Object.keys(fields).sort());
}

async function checkParity(browser, html) {
  const results = [];
  for (const path of [css || 'dist/glasskit-preset.css', 'dist/configurator.css']) {
    const fixture = await browser.newPage({ reducedMotion: 'reduce' });
    await fixture.setContent('<main data-glasskit-preset>' + html + '</main>');
    await fixture.addStyleTag({ path });
    if (path === 'dist/configurator.css') await fixture.addStyleTag({ content: overrideCSS(defaults) });
    const snapshots = [];
    for (const width of [1200, 390]) {
      await fixture.setViewportSize({ width, height: 800 });
      for (const theme of ['light', 'dark']) {
        snapshots.push(await fixture.evaluate(theme => {
          document.documentElement.dataset.theme = theme;
          document.querySelector('.tint').style.setProperty('--glasskit-preset-tint', 'rgb(56 138 122 / 14%)');
          return [...document.querySelectorAll('article, .glass-card--nested, aside')].map(node => {
            const style = getComputedStyle(node);
            return [style.backgroundImage, style.backgroundColor, style.opacity, style.boxShadow,
              style.backdropFilter || style.webkitBackdropFilter, style.getPropertyValue('--gl-in-glass-white')];
          });
        }, theme));
      }
    }
    await fixture.close();
    results.push(snapshots);
  }
  assert.deepEqual(results[0], results[1], 'Packaged and interactive defaults differ');
}

async function checkButtonFeedback(browser) {
  const page = await browser.newPage();
  await page.setContent('<main data-glasskit-preset><button class="glass-btn glass-card--glow">Action</button></main>');
  await page.addStyleTag({ path: css || 'dist/glasskit-preset.css' });
  const button = page.locator('button');
  const motion = await page.addStyleTag({ content: compilePreset('', {
    ...defaults, transition: 0, 'transition-fast': 80, easing: 'linear',
  }).locked });
  await button.hover();
  const timing = () => button.evaluate(el => {
    const s = getComputedStyle(el);
    return [parseFloat(s.transitionDuration), s.transitionTimingFunction.split(',')[0]];
  });
  assert.deepEqual(await timing(), [0, 'linear']);
  await page.mouse.down();
  assert.deepEqual(await timing(), [0.08, 'linear']);
  await page.mouse.up();
  await motion.evaluate(el => el.remove());
  await page.addStyleTag({ content: '* { transition: none !important }' });
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    await button.hover();
    for (const [scale, width] of [[1.032, 1], [0.972, 2]]) {
      if (width === 2) await page.mouse.down();
      const [actual, shadow] = await button.evaluate(el => {
        const styles = getComputedStyle(el);
        return [new DOMMatrix(styles.transform === 'none' ? undefined : styles.transform).a, styles.boxShadow];
      });
      assert.ok(Math.abs(actual - (reducedMotion === 'reduce' ? 1 : scale)) < 0.001);
      assert.ok(shadow.includes(width + 'px inset'));
    }
    await page.mouse.up();
  }
  await page.locator('main').evaluate(main => {
    main.innerHTML = '<div class="glass-tab-bar glasskit-tabs"><button class="glass-tab-bar__item" role="tab" aria-selected="true">Settings</button></div>';
  });
  const tab = page.getByRole('tab');
  for (const opacity of [40, 0]) {
    const borders = await page.addStyleTag({ content: compilePreset('', {
      ...defaults, 'border-medium': opacity,
    }).locked });
    for (const theme of ['light', 'dark']) {
      await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
      const [bar, edge, indicator] = await tab.evaluate(el => [
        getComputedStyle(el.parentElement).borderBottomColor,
        getComputedStyle(el).borderTopColor,
        getComputedStyle(el, '::after').borderBottomColor,
      ]);
      assert.equal(edge, bar);
      assert.equal(indicator, theme === 'light' ? 'rgba(255, 255, 255, 0.4)' : 'rgba(255, 255, 255, 0.25)');
      if (opacity === 0) assert.notEqual(edge, indicator);
    }
    await borders.evaluate(el => el.remove());
  }
  await page.mouse.move(0, 0);
  for (const state of ['rest', 'hover', 'press']) {
    if (state === 'hover') await tab.hover();
    if (state === 'press') await page.mouse.down();
    const shadows = await tab.evaluate(el => getComputedStyle(el).boxShadow);
    assert.ok(shadows === 'none' || shadows.split(/,(?![^(]*\))/).every(part => part.includes('inset')), shadows);
  }
  await page.mouse.up();
  await page.close();
}

async function checkStandalone(browser) {
  const page = await browser.newPage();
  await page.setContent(`<main data-glasskit-preset>
    <article class="glass-card glass-card--glow"></article>
    <button class="glass-pill glasskit-theme-switch">Theme</button>
    <button class="glass-pill glasskit-neutral">Print</button></main>`);
  await page.addStyleTag({ path: css || 'dist/glasskit-preset.css' });
  await page.addStyleTag({ content: '* { transition: none !important }' });
  const panel = page.locator('article');
  for (const theme of ['light', 'dark']) {
    await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    for (const selector of ['.glasskit-theme-switch', '.glasskit-neutral']) {
      const button = page.locator(selector);
      assert.equal(await filter(button), await filter(panel));
      for (const stop of ['top', 'mid', 'low', 'bottom']) {
        assert.equal(await alpha(button, stop), await alpha(panel, stop));
      }
      const rgb = selector === '.glasskit-neutral' ? '128, 128, 128'
        : theme === 'light' ? '255, 176, 32' : '107, 61, 190';
      const style = await button.evaluate(el => {
        const s = getComputedStyle(el);
        return [s.backgroundColor, s.opacity, s.backgroundImage];
      });
      assert.deepEqual(style.slice(0, 2), [`rgba(${rgb}, ${(defaults['btn-tint-alpha'] ?? 25) / 100})`, '1']);
      assert.match(style[2], /radial-gradient.*linear-gradient.*25%.*55%/);
    }
  }
  await page.locator('main').evaluate(el => { el.dataset.surface = 'solid'; });
  for (const button of await page.locator('button').all()) {
    assert.equal(await filter(button), 'none');
    assert.equal(await button.evaluate(el => getComputedStyle(el).backgroundImage), 'none');
  }
  await page.close();
}

async function checkFallbacks(browser) {
  const page = await browser.newPage();
  const bundle = await readFile(css || 'dist/glasskit-preset.css', 'utf8');
  for (const mode of ['no-mix', 'no-filter', 'no-mix-no-filter', 'reduced']) {
    // Simulate unsupported CSS in both feature queries and declarations.
    let content = bundle.replaceAll('(prefers-reduced-transparency: reduce)',
      mode === 'reduced' ? '(min-width: 0px)' : '(min-width: 100000px)');
    if (mode.includes('no-mix')) content = content.replaceAll('color-mix(', 'unsupported-mix(');
    if (mode.includes('no-filter')) content = content.replaceAll('backdrop-filter:', 'unsupported-filter:');
    await page.setContent('<main tabindex="-1" data-glasskit-preset><div class="glass-card glass-card--glow"><button class="glass-pill glasskit-theme-switch">Theme</button><div class="glass-tab-bar glasskit-tabs"><button role="tab" aria-selected="true">Selected</button></div></div></main>');
    await page.addStyleTag({ content: content + '\n* { transition: none !important }' });
    for (const theme of ['dark', 'light']) {
      await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
      await page.locator('main').focus();
      await page.keyboard.press('Tab');
      const card = page.locator('.glass-card');
      assert.equal(await filter(card), 'none');
      assert.ok(await card.evaluate(el => {
        const style = getComputedStyle(el);
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.fillStyle = style.backgroundColor;
        ctx.fillRect(0, 0, 1, 1);
        return style.backgroundImage === 'none' && ctx.getImageData(0, 0, 1, 1).data[3] === 255;
      }), mode);
      if (mode === 'reduced') assert.equal(await card.evaluate(el => getComputedStyle(el).boxShadow), 'none');
      assert.ok(await page.getByRole('tab').evaluate(el => {
        const marker = getComputedStyle(el, '::after');
        return marker.borderBottomColor === getComputedStyle(el).color && marker.borderBottomWidth === '3px';
      }), mode);
      const button = page.locator('.glasskit-theme-switch');
      await button.hover();
      await page.keyboard.down('Space');
      assert.ok(await button.evaluate(el => {
        const s = getComputedStyle(el);
        return el.matches(':focus-visible') && parseFloat(s.outlineWidth) >= 2 &&
          parseFloat(s.outlineOffset) === -parseFloat(s.outlineWidth) && s.boxShadow.includes('inset');
      }), mode);
      await page.keyboard.up('Space');
    }
  }
  await page.close();
}

async function checkPopup(browser) {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const content = await readFile(css || 'dist/glasskit-preset.css', 'utf8');
  for (const mode of ['glass', 'solid', 'reduced']) {
    await page.setContent(`<meta http-equiv="Content-Security-Policy" content="img-src 'self'">
      <main data-glasskit-preset data-surface="${mode}"><article class="glass-card">
      <select class="glass-select glass-select--popup" aria-label="City"><option>Bath</option><option>Perth</option></select>
    </article></main>`);
    await page.addStyleTag({ content: content.replaceAll('(prefers-reduced-transparency: reduce)',
      mode === 'reduced' ? '(min-width: 0px)' : '(min-width: 100000px)') });
    const select = page.locator('select');
    const arrow = await select.evaluate(el => getComputedStyle(el).backgroundImage);
    assert.equal(arrow.match(/linear-gradient/g)?.length, 2);
    assert.ok(!arrow.includes('url('));
    if (await select.evaluate(el => getComputedStyle(el).appearance !== 'base-select')) {
      await select.selectOption('Perth');
      assert.equal(await select.inputValue(), 'Perth');
      continue;
    }
    assert.equal(await select.evaluate(el => getComputedStyle(el).alignItems), 'center');
    await select.press('Space');
    await page.locator('select:open').waitFor();
    const [blur, reflection, shadow] = await select.evaluate(el => {
      const s = getComputedStyle(el, '::picker(select)');
      return [s.backdropFilter || s.webkitBackdropFilter, s.backgroundImage, s.boxShadow];
    });
    if (mode === 'glass') {
      assert.ok(blur.startsWith(`blur(${defaults['nested-blur']}px)`), blur);
      assert.match(reflection, /linear-gradient/);
      assert.match(shadow, /inset/);
    } else {
      assert.equal(blur, 'none');
      assert.equal(reflection, 'none');
      if (mode === 'reduced') assert.equal(shadow, 'none');
    }
    await page.keyboard.press('Escape');
    await page.locator('select:open').waitFor({ state: 'hidden' });
    assert.ok(await select.evaluate(el => el === document.activeElement));
  }
  await page.close();
}

async function checkLocks(browser) {
  const source = await readFile(new URL('../glasskit-preset.css', import.meta.url), 'utf8');
  const basic = Object.fromEntries(Object.keys(fields).map(key => [key, defaults[key]]));
  for (const checked of [false, true]) {
    const fixture = await browser.newPage({ reducedMotion: 'reduce' });
    const manifest = checked ? { ...basic, 'radius-card': 20, 'btn-height-sm': 36, 'shadow-focus': 5 } : basic;
    await fixture.addStyleTag({ path: 'dist/stock.css' });
    await fixture.addStyleTag({ content: compilePreset(source, manifest).locked });
    const results = await fixture.evaluate(() => {
      const controls = '<article class="glass-card glass-card--glow" style="--gl-radius-card:7px;--glasskit-preset-tint:red"><button class="glass-btn glass-btn--sm" style="--gl-btn-height-sm:51px">Test</button></article>';
      document.body.innerHTML = '<main data-glasskit-preset>' + controls + '</main>' + controls;
      return [...document.querySelectorAll('article')].map(card => [
        getComputedStyle(card).borderRadius, card.firstElementChild.offsetHeight, getComputedStyle(card).backgroundColor,
      ]);
    });
    assert.deepEqual(results[0].slice(0, 2), checked ? ['20px', 36] : ['7px', 51]);
    assert.deepEqual(results[1].slice(0, 2), ['7px', 51]);
    // The inset ring must work on stock GlassKit without a fork-specific focus rule.
    await fixture.locator('main').evaluate(el => { el.innerHTML = '<input class="glass-input" aria-label="Name">'; });
    const field = fixture.locator('input');
    await field.focus();
    assert.equal(await field.evaluate(el => getComputedStyle(el).outlineOffset), checked ? '-5px' : '-2px');
    if (!await fixture.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches)) {
      assert.equal(results[0][2], 'rgb(255, 0, 0)');
    }
    await fixture.close();
  }
}

async function checkOptionalControls(browser) {
  const page = await browser.newPage({ viewport: { width: 320, height: 620 } });
  const module = await readFile(process.argv[3] ?? 'showcase/controls.mjs');
  await page.route('https://fixture.invalid/**', route =>
    route.request().url().endsWith('/controls.mjs')
      ? route.fulfill({ body: module, contentType: 'text/javascript' })
      : route.fulfill({ body: '<!doctype html><html data-glasskit-preset><body></body></html>', contentType: 'text/html' }));
  await page.goto('https://fixture.invalid/');
  await page.addStyleTag({ path: css ?? 'dist/glasskit-preset.css' });
  await page.evaluate(async () => {
    const { mountTabs, mountColourPicker } = await import('/controls.mjs');
    for (const id of ['first', 'second']) {
      const group = document.createElement('section');
      group.id = id;
      group.className = 'glass-card glass-card--glow';
      group.innerHTML = '<section>Details</section><section><button value="#123abc"></button></section>';
      document.body.append(group);
      const [details, accent] = group.children;
      const { addTab, select } = mountTabs(group, id);
      const start = addTab('Details', details);
      addTab('Colour', accent);
      select(start);
      mountColourPicker(accent.firstElementChild, 'Accent');
    }
  });
  const second = page.locator('#second');
  await second.getByRole('tab', { name: 'Details' }).press('ArrowRight');
  assert.equal(await page.locator('#first').getByRole('tabpanel').innerText(), 'Details');
  const trigger = second.getByRole('button', { name: 'Accent' });
  await second.evaluate(group => {
    const form = document.createElement('form');
    form.dataset.theme = 'dark';
    form.dataset.glasskitPreset = '';
    form.style.setProperty('--glasskit-preset-tint', 'teal');
    group.before(form);
    form.append(group);
  });
  await trigger.click();
  const dialog = page.getByRole('dialog');
  assert.deepEqual(await dialog.evaluate(el => [
    el.closest('form') === null, el.closest('[data-theme]')?.dataset.theme,
    el.parentElement.hasAttribute('data-glasskit-preset'),
    getComputedStyle(el).getPropertyValue('--glasskit-preset-tint').trim(),
  ]), [true, 'dark', true, 'teal']);
  const field = dialog.getByRole('textbox');
  await field.focus();
  assert.ok(await field.evaluate(el => {
    el.classList.add('glass-input--error');
    const ring = getComputedStyle(el).getPropertyValue('--gl-focus-ring');
    el.classList.remove('glass-input--error');
    return ring.includes('color-mix') && ring !== getComputedStyle(el).getPropertyValue('--gl-focus-ring');
  }));
  await field.fill('#27ac81');
  await page.getByRole('button', { name: 'Done' }).click();
  assert.equal(await trigger.textContent(), '#27ac81');
  assert.equal(await page.locator('#first .glasskit-colour').textContent(), '#123abc');
  assert.ok(await trigger.evaluate(el => el === document.activeElement));
  await checkPickerPreview(page);
  await checkFile(page);
  await page.close();
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({ executablePath: process.env[`PLAYWRIGHT_${engine.name().toUpperCase()}_EXECUTABLE`] });
  try {
    await checkButtonFeedback(browser);
    await checkStandalone(browser);
    await checkFallbacks(browser);
    await checkPopup(browser);
    await checkLocks(browser);
    await checkOptionalControls(browser);
    const page = await browser.newPage({ viewport: { width: 1100, height: 800 }, reducedMotion: 'no-preference' });
    const { locked } = compilePreset('', { ...defaults, 'focus-ring': '#112233', 'shadow-depth': 2 });
    for (const reduced of [false, true]) {
      await page.setContent('<main data-glasskit-preset></main>');
      await page.addStyleTag({ content: ':root { --gl-focus-ring: #ffffff; }' +
        locked.replaceAll('(prefers-reduced-transparency: reduce)', reduced ? '(min-width: 0px)' : '(min-width: 100000px)') });
      const ring = await page.locator('main').evaluate(n => getComputedStyle(n).getPropertyValue('--gl-focus-ring').trim());
      assert.equal(ring, reduced ? '#ffffff' : '#112233');
    }
    if (css) {
      await page.route('**/dist/glasskit-preset.css', async (route) => {
        await route.fulfill({ body: await readFile(css), contentType: 'text/css' });
      });
    }
    const renderer = page.waitForResponse(response => new URL(response.url()).pathname === assetPath('canyon-flow/canyon-flow.js'));
    await page.goto(new URL("compare.html", previewUrl).href);
    assert.equal((await renderer).status(), 200);
    await checkFields(page);
    await page.getByRole('button', { name: 'Pause background' }).click();
    await page.getByRole('button', { name: 'Resume background' }).click();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await checkParity(browser, await page.locator('#examples').innerHTML());
    const lockedStyle = await page.evaluate(() => {
      const fixture = document.createElement('section');
      fixture.setAttribute('data-glasskit-preset', '');
      fixture.style.setProperty('--glasskit-preset-blur', '99px');
      fixture.innerHTML = '<article class="glass-card glass-card--glow"></article>';
      document.body.append(fixture);
      const card = fixture.firstElementChild;
      const untinted = getComputedStyle(card).backgroundColor;
      card.style.setProperty('--glasskit-preset-tint', 'rgb(72 92 160 / 20%)');
      const styles = getComputedStyle(card);
      const result = {
        untinted,
        tinted: styles.backgroundColor,
        filter: styles.backdropFilter || styles.webkitBackdropFilter,
      };
      fixture.remove();
      return result;
    });
    if (!(await page.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches))) {
      assert.equal(lockedStyle.untinted, 'rgba(0, 0, 0, 0)');
      assert.equal(lockedStyle.tinted, 'rgba(72, 92, 160, 0.2)');
      assert.ok(lockedStyle.filter.startsWith(`blur(${defaults.blur}px)`));
    }
    const frame = page.frameLocator('#preset-preview');
    const card = frame.locator('article').first();
    const nested = frame.locator('.glass-card--nested');
    if (await card.evaluate(() => matchMedia("(prefers-reduced-transparency: reduce)").matches)) {
      assert.equal(await filter(card), "none");
      // Windows WebKit can report Reduce Transparency with no supported emulation API.
      const stylesheet = await readFile("dist/configurator.css", "utf8");
      await (await page.locator('#preset-preview').elementHandle()).contentFrame().then(preset => preset.addStyleTag({ content: stylesheet
        .replaceAll("not all and (prefers-reduced-transparency: reduce)", "all")
        .replaceAll("(prefers-reduced-transparency: reduce)", "(min-width: 100000px)") }));
      console.log(`${engine.name()} reduced transparency passed; simulating the glass preference`);
    }
    await sameBlur(card, defaults.blur);
    await sameBlur(nested, defaults['nested-blur']);
    await brightness(card, 'light');
    const stock = page.frameLocator('#stock-preview').locator('article').first();
    assert.deepEqual(await stock.evaluate(node => [...node.ownerDocument.styleSheets].map(sheet => new URL(sheet.href).pathname)),
      ['dist/stock.css', 'canyon-flow/canyon-flow.css', 'showcase.css'].map(assetPath));
    assert.equal(await page.locator('link[href*="stock.css"]').count(), 0);
    const theme = page.getByRole('button', { name: 'Dark theme' });
    const compact = page.getByText('Compact controls');
    const compactCard = frame.locator('article[data-density="compact"]');
    const stockTint = page.frameLocator('#stock-preview').locator('.tint');
    const presetTint = frame.locator('.tint');
    const background = (element) => element.evaluate(node => getComputedStyle(node).backgroundColor);
    for (const mode of ['light', 'dark']) {
      for (const [surface, blur] of [[card, defaults.blur], [compactCard, defaults.blur], [nested, defaults['nested-blur']]]) {
        const layer = await surface.evaluate(node => {
          const style = getComputedStyle(node);
          return [style.getPropertyValue('--gl-in-glass-white').trim(), style.opacity];
        });
        assert.deepEqual(layer, [surface === nested ? '50%' : '100%', '1']);
        for (const stop of ['top', 'mid', 'low', 'bottom']) {
          assert.equal(await alpha(surface, stop), defaults[`${mode}-${stop}`]);
        }
        assert.match(await surface.evaluate(node => getComputedStyle(node).backgroundImage), /\) 0%, .*\) 25%, .*\) 55%, .*\) 100%\)/);
        await sameBlur(surface, blur);
      }
      assert.equal(await background(stockTint), 'rgba(56, 138, 122, 0.14)');
      assert.equal(await background(presetTint), await background(stockTint));
      const opposite = mode === 'light' ? 'dark' : 'light';
      await card.evaluate((node, theme) => { node.dataset.theme = theme; }, opposite);
      await brightness(card, opposite);
      assert.equal(await alpha(card, 'top'), defaults[`${opposite}-top`]);
      await card.evaluate(node => { delete node.dataset.theme; });
      await compact.click();
      await sameBlur(card, defaults.blur);
      await compact.click();
      await theme.click();
    }
    const stockFilter = await filter(stock);
    await page.locator('#blur').fill('14');
    assert.match(await filter(card), /^blur\(14px\)/);
    assert.equal(await filter(stock), stockFilter);
    await page.locator('#blur').fill(String(defaults.blur));
    await page.getByRole('button', { name: 'Dark theme' }).click();
    await brightness(card, 'dark');
    assert.equal(await stock.evaluate(node => node.ownerDocument.documentElement.dataset.theme), 'dark');
    assert.equal(await nested.evaluate(node => getComputedStyle(node).getPropertyValue('--gl-in-glass-shade').trim()), 'transparent');
    const backdrop = element => element.evaluate(node => {
      const terrain = node.ownerDocument.querySelector('.canyon-flow');
      return [terrain.dataset.config, getComputedStyle(terrain).backgroundImage];
    });
    assert.deepEqual(await backdrop(card), await backdrop(stock));
    assert.notEqual((await backdrop(stock))[1], 'none');
    assert.equal(await page.locator('#top').inputValue(), String(defaults['dark-top']));
    await page.locator('#top').fill('32');
    await page.locator('#saturation').fill('175');
    assert.match(await card.evaluate(node => getComputedStyle(node).backgroundImage), /32%|0\.32/);
    assert.match(await filter(card), /saturate\(1\.75\)/);
    await page.getByRole('button', { name: 'Dark theme' }).click();
    assert.equal(await page.locator('#top').inputValue(), String(defaults['light-top']));
    await page.getByRole('button', { name: 'Dark theme' }).click();
    assert.equal(await page.locator('#top').inputValue(), '32');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export preset.json' }).click();
    const exported = await download;
    assert.equal(exported.suggestedFilename(), 'preset.json');
    assert.deepEqual(JSON.parse(await readFile(await exported.path(), 'utf8')),
      { ...defaults, 'dark-top': 32, saturation: 175 });
    await page.getByRole('button', { name: 'Reset tuning' }).click();
    assert.equal(await page.locator('#top').inputValue(), String(defaults['dark-top']));
    assert.ok((await filter(card)).includes(`saturate(${defaults.saturation / 100})`));
    await page.getByLabel('View', { exact: true }).selectOption('stock');
    assert.equal(await page.locator('#preset-preview').isVisible(), false);
    assert.equal(await page.locator('#stock-preview').isVisible(), true);
    await page.getByLabel('View', { exact: true }).selectOption('both');
    await page.getByLabel('Preview width', { exact: true }).selectOption('phone');
    assert.equal((await page.locator('#glasskit-preset').boundingBox()).width, 390);
    assert.equal((await page.locator('#stock-preview').boundingBox()).width, 390);
    await sameBlur(card, defaults.blur);
    await page.getByLabel('Preview width', { exact: true }).selectOption('actual');
    assert.equal(await card.evaluate(node => node.ownerDocument.defaultView.innerWidth),
      await page.locator('#glasskit-preset').evaluate(node => node.clientWidth));
    await page.getByLabel('Preview width', { exact: true }).selectOption('auto');
    assert.equal(await alpha(card, 'top'), defaults['dark-top']);
    await page.getByText('Compact controls').click();
    await sameBlur(card, defaults.blur);
    await page.getByText('Compact controls').click();
    await page.setViewportSize({ width: 320, height: 720 });
    await page.waitForFunction(() => document.querySelector('#preset-preview').contentWindow.innerWidth <= 320);
    await sameBlur(card, defaults.blur);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    const trigger = frame.getByRole('button', { name: 'Open details' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    assert.equal(await frame.getByRole('dialog').count(), 1);
    await page.keyboard.press('Escape');
    assert.equal(await frame.getByRole('dialog').count(), 0);
    assert.equal(await trigger.evaluate(node => node.ownerDocument.activeElement === node), true);
    await nested.evaluate(node => { node.ownerDocument.documentElement.dataset.surface = 'solid'; });
    assert.equal(await filter(nested), 'none');
    assert.equal(await nested.evaluate(node => getComputedStyle(node).getPropertyValue('--gl-in-glass-white').trim()), '100%');
    await nested.evaluate(node => { delete node.ownerDocument.documentElement.dataset.surface; });
    if (engine === chromium) {
      await page.emulateMedia({ forcedColors: 'active' });
      for (const dark of [true, false]) {
        assert.equal(await theme.getAttribute('aria-pressed'), String(dark));
        for (const surface of [card, compactCard, nested, presetTint]) {
          assert.equal(await filter(surface), 'none');
          const alpha = await surface.evaluate(node => {
            const canvas = node.ownerDocument.createElement('canvas');
            canvas.width = canvas.height = 1;
            const context = canvas.getContext('2d');
            context.fillStyle = getComputedStyle(node).backgroundColor;
            context.fillRect(0, 0, 1, 1);
            return context.getImageData(0, 0, 1, 1).data[3];
          });
          assert.equal(alpha, 255);
        }
        await theme.click();
      }
    }
    const editor = await browser.newPage({ viewport: { width: 320, height: 850 }, reducedMotion: 'reduce' });
    await editor.emulateMedia({ colorScheme: 'light' });
    await editor.addInitScript(() => {
      if (!localStorage.getItem('glasskit-preset-theme')) localStorage.setItem('glasskit-preset-theme', 'invalid');
    });
    await editor.goto(previewUrl);
    const exportButton = editor.getByRole('button', { name: 'Export preset.json' });
    await exportButton.waitFor();
    await checkFields(editor);
    assert.equal(await editor.locator('#motion').count(), 0);
    const sizes = await editor.locator('.tuning-control:visible').evaluateAll(controls => controls.map(control => {
      const field = control.querySelector('input[type=number]');
      const suffix = control.querySelector('.glass-input-wrap__suffix');
      const box = field.getBoundingClientRect();
      const unit = suffix.getBoundingClientRect();
      return [box.width, box.height, unit.width > 0 && unit.left > box.left && unit.right < box.right &&
        unit.top > box.top && unit.bottom < box.bottom, suffix.textContent];
    }));
    for (const [width, height, inside] of sizes) {
      assert.deepEqual([width, height, inside], [76, 36, true]);
    }
    assert.deepEqual(sizes.map(row => row[3]), ['px', 'px', '×', ...Array(6).fill('%')]);
    assert.equal(await editor.locator('iframe').count(), 0);
    assert.equal(await editor.evaluate(() => document.documentElement.scrollWidth), 320);
    assert.equal(await editor.getByRole('heading', { level: 1 }).innerText(), 'GlassKit Preset Configurator');
    assert.equal(await editor.locator('.gradient-ribbons').getAttribute('data-theme'), 'light');
    assert.notEqual(await editor.locator('.gradient-ribbons').evaluate(node => getComputedStyle(node).backgroundImage), 'none');
    const version = require('../package.json').version;
    assert.match(version, /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/);
    const repo = editor.locator('.glasskit-signature a');
    assert.ok(await repo.evaluate(link => link.offsetWidth === link.parentElement.clientWidth));
    assert.equal(await repo.innerText(), 'forbish/GlassKitPreset - v' + version);
    assert.equal(await editor.locator('header a').count(), 0);
    assert.equal(await repo.getAttribute('href'), 'https://github.com/forbish/GlassKitPreset');
    assert.ok(await repo.locator('svg').isVisible());
    await exportButton.focus();
    await editor.keyboard.press('Tab');
    assert.ok(await repo.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle === 'solid'));
    await repo.hover();
    const logoAnimation = () => repo.locator('svg').evaluate(el => getComputedStyle(el).animationName);
    assert.equal(await logoAnimation(), 'none');
    async function checkActions(radius) {
      for (const button of [editor.locator('#theme'), editor.locator('#reset'), editor.locator('#import'), exportButton]) {
        await button.evaluate(node => Promise.allSettled(node.getAnimations().map(animation => animation.finished)));
        await sameBlur(button, radius);
        const tint = await button.evaluate(node => {
          const ctx = document.createElement('canvas').getContext('2d');
          ctx.fillStyle = getComputedStyle(node).backgroundColor;
          ctx.fillRect(0, 0, 1, 1);
          return ctx.getImageData(0, 0, 1, 1).data[3];
        });
        assert.ok(tint > 0 && tint < 255);
        if (['theme', 'reset', 'export'].includes(await button.getAttribute('id'))) assert.ok(tint < 102);
      }
    }
    await checkActions(defaults['nested-blur']);
    const panel = editor.locator('#tuning');
    await editor.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const mobileFooter = await editor.locator('.glasskit-signature').boundingBox();
    const controls = await panel.boundingBox();
    assert.ok(mobileFooter.y > controls.y + controls.height);
    assert.ok(Math.abs(850 - mobileFooter.y - mobileFooter.height - 16) < 1);
    const header = editor.locator('.configurator-header');
    await sameBlur(header, defaults.blur);
    await sameBlur(panel, defaults.blur);
    await editor.setViewportSize({ width: 1200, height: 780 });
    const slider = editor.locator('#blur');
    const number = editor.getByRole('spinbutton', { name: 'Blur px', exact: true });
    async function checkFieldEdge(factor) {
      if (defaults['border-medium'] == null) return;
      await editor.waitForFunction(alpha => {
        const sample = document.createElement('span');
        sample.style.color = `rgb(255 255 255 / ${alpha})`;
        const selected = document.querySelector('.glasskit-tabs > [aria-selected=true]');
        const accent = getComputedStyle(selected, '::after');
        return accent.borderBottomWidth === '3px' && accent.borderBottomColor === (document.documentElement.dataset.theme === 'dark' ? 'rgba(255, 255, 255, 0.25)' : 'rgba(255, 255, 255, 0.4)') &&
          ['.tuning-value input[type=number]', '#theme', '.tuning-actions .glass-toggle__track', '.glasskit-tabs'].every(selector =>
          getComputedStyle(document.querySelector(selector)).borderBottomColor === sample.style.color);
      }, defaults['border-medium'] * factor / 100);
    }
    await checkFieldEdge(1);
    assert.equal(await editor.getByRole('spinbutton').count(), 9);
    assert.equal(await slider.inputValue(), String(defaults.blur));
    assert.ok(await editor.locator('#tuning input[type=range]').evaluateAll(nodes => nodes.every(n => n.tabIndex === -1)));
    await editor.locator('#theme').focus();
    await editor.keyboard.press('Tab');
    assert.ok(await number.evaluate(n => n === document.activeElement));
    await editor.keyboard.type('12');
    assert.equal(await number.inputValue(), '12');
    await editor.keyboard.press('Tab');
    assert.ok(await editor.getByRole('spinbutton', { name: 'Nested blur px' }).evaluate(n => n === document.activeElement));
    await editor.keyboard.press('Shift+Tab');
    assert.ok(await number.evaluate(n => n === document.activeElement));
    await number.fill('14');
    await number.evaluate(node => Promise.all(node.getAnimations().map(animation => animation.finished)));
    assert.equal(await number.evaluate(node => getComputedStyle(node).outlineWidth), '2px');
    assert.ok(await number.evaluate(node => document.activeElement === node && getComputedStyle(node).outlineOffset === '-2px'));
    assert.equal(await number.evaluate(field => field.nextElementSibling.innerText), 'px');
    assert.equal(await slider.inputValue(), '14');
    await sameBlur(header, 14);
    await sameBlur(panel, 14);
    await number.fill('41');
    await number.blur();
    assert.equal(await number.inputValue(), '14');
    await slider.press('ArrowRight');
    assert.equal(await number.inputValue(), '15');
    assert.equal(await slider.inputValue(), '15');
    assert.equal(await panel.evaluate(node => getComputedStyle(node).getPropertyValue('--glasskit-preset-blur').trim()), '15px');
    const switcher = editor.getByRole('button', { name: 'Dark mode' });
    assert.equal((await switcher.textContent()).trim(), '');
    assert.ok(await switcher.locator('.sun').isVisible());
    assert.equal(await switcher.locator('.sun path').evaluate(node => getComputedStyle(node).stroke), 'rgb(0, 0, 0)');
    assert.ok(await switcher.locator('.moon').isHidden());
    assert.equal(await editor.getByRole('tab', { selected: true }).innerText(), 'Light Gradient');
    await switcher.click();
    await checkFieldEdge(0.625);
    assert.equal(await switcher.getAttribute('aria-pressed'), 'true');
    assert.equal(await editor.locator('.gradient-ribbons').getAttribute('data-theme'), 'dark');
    assert.ok(await switcher.locator('.moon').isVisible());
    assert.equal(await switcher.locator('.moon').evaluate(node => getComputedStyle(node).stroke), 'rgb(255, 255, 255)');
    assert.ok(await switcher.locator('.sun').isHidden());
    assert.equal(await editor.getByRole('heading', { level: 2, name: 'Settings' }).count(), 1);
    const tabs = editor.getByRole('tab');
    assert.equal(await tabs.count(), 2);
    const lightGroup = editor.getByRole('tabpanel', { name: 'Light Gradient' });
    const darkGroup = editor.getByRole('tabpanel', { name: 'Dark Gradient' });
    assert.ok(await darkGroup.isVisible());
    await editor.getByRole('tab', { name: 'Light Gradient' }).click();
    await editor.locator('#light-top').focus();
    assert.equal(await editor.locator('html').getAttribute('data-theme'), 'light');
    await editor.locator('#blur').focus();
    assert.equal(await editor.locator('html').getAttribute('data-theme'), 'light');
    await lightGroup.hover();
    assert.equal(await editor.locator('html').getAttribute('data-theme'), 'light');
    await lightGroup.getByRole('spinbutton').first().fill('23');
    assert.equal(await editor.locator('#light-top').inputValue(), '23');
    assert.equal(await editor.locator('#dark-top').inputValue(), String(defaults['dark-top']));
    await exportButton.hover();
    assert.equal(await editor.locator('html').getAttribute('data-theme'), 'light');
    assert.equal(await editor.evaluate(() => localStorage.getItem('glasskit-preset-theme')), 'dark');
    await editor.getByRole('tab', { name: 'Dark Gradient' }).click();
    await darkGroup.getByRole('spinbutton').first().fill('31');
    const exportEvent = editor.waitForEvent('download');
    await exportButton.click();
    const editorDownload = await exportEvent;
    assert.equal(editorDownload.suggestedFilename(), 'preset.json');
    assert.deepEqual(JSON.parse(await readFile(await editorDownload.path(), 'utf8')),
      { ...defaults, blur: 15, 'light-top': 23, 'dark-top': 31 });
    const resetWidth = () => editor.locator('#reset').evaluate(el => el.offsetWidth);
    const resetSize = await resetWidth();
    await editor.getByRole('button', { name: 'Reset tuning' }).click();
    assert.equal(await resetWidth(), resetSize);
    assert.equal(await slider.inputValue(), String(defaults.blur));
    assert.equal(await number.inputValue(), String(defaults.blur));
    assert.equal(await editor.locator('#import-status').textContent(), '');
    await editor.getByRole('button', { name: 'Restore tuning' }).click();
    assert.equal(await number.inputValue(), '15');
    const picker = editor.locator('#preset-file');
    const load = values => picker.setInputFiles({
      name: 'preset.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(values)),
    });
    const basic = Object.fromEntries(Object.keys(fields).map(key => [key, defaults[key]]));
    const imported = { ...basic, blur: 6, 'nested-blur': 3, 'dark-top': 0 };
    await load({ ...imported, 'compact-blur': 17.5, 'blur-light': 16, 'blur-soft': 12, 'blur-heavy': 40 });
    await editor.getByText(/replace separate compact and control blurs/).waitFor();
    await sameBlur(panel, 6);
    await checkActions(3);
    await load({ ...imported, blur: 4, edge: 101 });
    await editor.getByText(/Import failed/).waitFor();
    assert.equal(await slider.inputValue(), '6');
    await editor.locator('#reset').click();
    await editor.locator('#reset').click();
    const roundTrip = editor.waitForEvent('download');
    await exportButton.click();
    assert.deepEqual(JSON.parse(await readFile(await (await roundTrip).path(), 'utf8')), imported);
    if (!await editor.locator('#advanced').isChecked()) await editor.locator('.tuning-actions .glass-toggle').click();
    const corners = editor.getByRole('tab', { name: 'Borders & corners' });
    await corners.click();
    const radius = editor.locator('#radius-card');
    assert.ok(await radius.isDisabled());
    await editor.getByRole('checkbox', { name: 'Override Card radius' }).check();
    await editor.getByRole('spinbutton', { name: 'Card radius px' }).fill('8');
    assert.equal(await panel.evaluate(node => getComputedStyle(node).borderRadius), '8px');
    assert.equal(await editor.locator('.sample').evaluate(node => getComputedStyle(node).borderRadius), '8px');
    await editor.locator('.tuning-actions .glass-toggle').click();
    const custom = editor.waitForEvent('download');
    await exportButton.click();
    const values = JSON.parse(await readFile(await (await custom).path(), 'utf8'));
    assert.deepEqual(values, { ...imported, 'radius-card': 8 });
    await editor.locator('#reset').click();
    assert.equal(await radius.isDisabled(), !Object.hasOwn(defaults, 'radius-card'));
    assert.equal(await radius.inputValue(), String(defaults['radius-card'] ?? 24));
    await load(values);
    await editor.getByText(/Preset imported/).waitFor();
    assert.equal(await radius.inputValue(), '8');
    await corners.click();
    await editor.getByRole('checkbox', { name: 'Override Card radius' }).uncheck();
    assert.ok(await radius.isDisabled());
    assert.equal(await panel.evaluate(node => getComputedStyle(node).borderRadius), '24px');
    assert.equal(await tabs.count(), 2 + Object.keys(groups).length);
    await editor.setViewportSize({ width: 390, height: 844 });
    const bar = editor.locator('#overrides .glass-tab-bar');
    const scrollTheme = () => bar.evaluate(n => getComputedStyle(n).scrollbarColor);
    assert.ok(await bar.evaluate(n => n.scrollWidth > n.clientWidth));
    const darkScrollbar = await scrollTheme();
    if (darkScrollbar) {
      for (const selector of ['html', '.foreground']) {
        const scroller = editor.locator(selector);
        const original = await scroller.evaluate(el => getComputedStyle(el).scrollbarColor);
        assert.notEqual(original, 'auto');
        assert.ok(await scroller.evaluate(el => {
          const before = getComputedStyle(el).scrollbarColor;
          el.style.setProperty('--glasskit-scrollbar-thumb', 'magenta');
          const tinted = getComputedStyle(el).scrollbarColor;
          el.style.removeProperty('--glasskit-scrollbar-thumb');
          return tinted !== before;
        }));
      }
    }
    await tabs.first().press('ArrowLeft');
    assert.equal(await tabs.last().getAttribute('aria-selected'), 'true');
    assert.equal(await editor.getByRole('tabpanel').count(), 1);
    await tabs.last().press('Home');
    assert.ok(await lightGroup.isVisible());
    if (darkScrollbar) {
      await editor.waitForFunction(color => getComputedStyle(document.querySelector('#overrides .glass-tab-bar')).scrollbarColor !== color, darkScrollbar, { timeout: 2000 });
    }
    assert.ok(await radius.isHidden());
    await editor.getByRole('tab', { name: 'Reflections' }).click();
    assert.equal(await editor.locator('html').getAttribute('data-theme'), 'dark');
    await editor.getByRole('checkbox', { name: 'Override Thumb highlight' }).check();
    const thumb = editor.locator('.sample .glass-toggle__thumb');
    const shine = editor.getByRole('spinbutton', { name: 'Thumb highlight %' });
    await shine.fill('0');
    const thumbShadow = () => thumb.evaluate(async n => {
      await Promise.allSettled(n.getAnimations().map(animation => animation.finished));
      return getComputedStyle(n).boxShadow;
    });
    const dim = await thumbShadow();
    await shine.fill('100');
    assert.notEqual(await thumbShadow(), dim);
    await editor.setViewportSize({ width: 1366, height: 768 });
    for (const tab of await tabs.all()) {
      await tab.click();
      assert.equal(await editor.getByRole('tabpanel').count(), 1);
      assert.ok(await editor.locator('.sample [data-for]:visible').count() > 0);
      assert.equal(await editor.locator('.sample .glass-label').evaluate(n => getComputedStyle(n).color),
        await panel.evaluate(n => getComputedStyle(n).color));
      assert.ok((await panel.boundingBox()).height <= 768);
    }
    const sampleButton = editor.locator('#sample-button');
    const solid = await editor.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)').matches);
    assert.equal(await sampleButton.evaluate(button => getComputedStyle(button).backgroundImage.includes('radial-gradient')), !solid);
    await sampleButton.click();
    assert.ok(await editor.locator('#sample-field').evaluate(n => n === document.activeElement));
    assert.ok(await editor.locator('#sample-field').evaluate(n => {
      const style = getComputedStyle(n);
      return parseFloat(style.outlineOffset) === -parseFloat(style.outlineWidth) && style.boxShadow.includes('inset');
    }));
    await editor.getByRole('checkbox', { name: 'Override Ring colour' }).check();
    const colour = editor.locator('#focus-ring');
    await colour.click();
    assert.ok(await editor.locator('.glasskit-colour-dialog').evaluate(dialog =>
      getComputedStyle(dialog).backgroundColor === getComputedStyle(document.querySelector('#tuning')).backgroundColor));
    await editor.locator('.glasskit-colour-code input').fill('invalid');
    await editor.locator('.glasskit-colour-code input').press('Enter');
    assert.ok(await editor.locator('.glasskit-colour-dialog').isVisible());
    await editor.locator('.glasskit-colour-dialog input[type=range]').first().fill('120');
    assert.match(await editor.locator('.glasskit-colour-code input').inputValue(), /^#00[0-9a-f]{2}00$/);
    const focusColour = () => colour.evaluate(el => getComputedStyle(el).getPropertyValue('--gl-focus-ring').trim());
    await editor.locator('.glasskit-colour-code input').fill('#aa2266');
    assert.equal(await focusColour(), '#aa2266');
    assert.equal(await colour.evaluate(el => el.value), '#00618c');
    await editor.keyboard.press('Escape');
    await editor.waitForFunction(value => getComputedStyle(document.querySelector('#focus-ring')).getPropertyValue('--gl-focus-ring').trim() === value, '#00618c');
    assert.equal(await colour.textContent(), '#00618c');
    assert.ok(await colour.evaluate(button => document.activeElement === button));
    await colour.click();
    await editor.locator('.glasskit-colour-code input').fill('112233');
    await editor.getByRole('button', { name: 'Done' }).click();
    assert.equal(await colour.textContent(), '#112233');
    const all = { ...imported, ...Object.fromEntries(Object.entries(advanced).map(([key, spec]) => [key, spec[5]])),
      'radius-input': 9, 'btn-tint-alpha': 37, 'btn-height-sm': 48, 'focus-ring': '#aa2266', easing: 'linear', transition: 310 };
    await load(all);
    await editor.getByText(/Preset imported/).waitFor();
    assert.equal(await editor.locator('#overrides input:checked').count(), Object.keys(advanced).length);
    await editor.waitForFunction(() => getComputedStyle(document.querySelector('#sample-field')).borderRadius === '9px');
    assert.equal(await editor.locator('#sample-field').evaluate(n => getComputedStyle(n).borderRadius), '9px');
    assert.equal(await editor.locator('#reset').evaluate(n => n.offsetHeight), 48);
    await editor.waitForFunction(() => ['#sample-star', '.glasskit-theme-switch'].every(selector =>
      getComputedStyle(document.querySelector(selector)).backgroundColor.endsWith(', 0.37)')));
    if (!await editor.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches)) {
      assert.equal(await editor.locator('main').evaluate(n => getComputedStyle(n).getPropertyValue('--gl-focus-ring').trim()), '#aa2266');
    }
    const complete = editor.waitForEvent('download');
    await exportButton.click();
    assert.deepEqual(JSON.parse(await readFile(await (await complete).path(), 'utf8')), all);
    await load(imported);
    await editor.locator('#overrides input:checked').first().waitFor({ state: 'detached' });
    await editor.reload();
    assert.equal(await switcher.getAttribute('aria-pressed'), 'true');
    assert.ok(await darkGroup.isVisible());
    await switcher.click();
    await editor.emulateMedia({ colorScheme: 'dark' });
    await editor.locator('html[data-theme="dark"]').waitFor();
    await editor.setViewportSize({ width: 1200, height: 1100 });
    // The theme pill stays round independently of the configured small buttons.
    const height = locator => locator.evaluate(node => node.offsetHeight);
    await checkActions(defaults['nested-blur']);
    assert.equal(await height(switcher), 44);
    assert.equal(await height(editor.locator('#reset')), defaults['btn-height-sm'] ?? 44);
    assert.equal(await height(exportButton), defaults['btn-height-sm'] ?? 44);
    const bubble = await editor.locator('.glasskit-signature').boundingBox();
    assert.ok(Math.abs(1100 - bubble.y - bubble.height - 16) < 1);
    await editor.emulateMedia({ reducedMotion: 'no-preference' });
    await repo.hover();
    assert.equal(await logoAnimation(), 'glasskit-nod');
    assert.equal(await editor.locator('#motion').count(), 0);
    await editor.getByRole('tab', { name: 'Light Gradient' }).click();
    await lightGroup.hover();
    await editor.locator('html[data-theme="light"]').waitFor();
    await exportButton.hover();
    assert.equal(await editor.locator('html').getAttribute('data-theme'), 'light');
    await editor.locator('.tuning-actions .glass-toggle').click();
    await editor.getByRole('tab', { name: 'Motion', exact: true }).click();
    assert.ok(await editor.locator('#easing').evaluate(el => el.classList.contains('glass-select--popup')));
    await editor.getByRole('tab', { name: 'Focus', exact: true }).click();
    await editor.locator('html[data-theme="dark"]').waitFor();

    await editor.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage unavailable'); } });
    });
    await editor.reload();
    assert.equal(await switcher.getAttribute('aria-pressed'), 'true');
    await switcher.click();
    await editor.locator('html[data-theme="light"]').waitFor();
    assert.equal(await switcher.getAttribute('aria-pressed'), 'false');
    // A missing setting in the inactive theme must also block export.
    await editor.locator('main').evaluate(node => node.style.setProperty('--glasskit-preset-dark-top', '101%'));
    await exportButton.click();
    assert.ok(await exportButton.isDisabled());
    await editor.locator('#reset').click();
    assert.ok(await exportButton.isEnabled());
    await editor.route('**/dist/configurator.css', route => route.abort());
    for (const path of ['./', 'compare.html']) {
      await editor.goto(new URL(path, previewUrl).href);
      await editor.getByRole('alert').waitFor();
      assert.ok(await exportButton.isDisabled());
    }
    for (const colorScheme of ['light', 'dark']) {
      const phone = await browser.newPage({ colorScheme, isMobile: true, hasTouch: true,
        reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
      await phone.goto(previewUrl);
      await phone.locator('#export:enabled').waitFor();
      const field = phone.locator('.tuning-value input:visible:enabled').last();
      await field.focus();
      const focused = await field.elementHandle();
      for (const [width, height] of [[390, 844], [844, 390], [320, 450], [390, 844]]) {
        await phone.setViewportSize({ width, height });
        await phone.waitForFunction(([width, height, focused]) => {
          const box = document.activeElement.getBoundingClientRect();
          const wall = document.querySelector('.gradient-ribbons').getBoundingClientRect();
          const top = visualViewport.offsetTop;
          return innerWidth === width && innerHeight === height && document.activeElement === focused &&
            parseFloat(getComputedStyle(focused).outlineWidth) >= 2 &&
            box.top >= top + 5 && box.bottom <= top + visualViewport.height - 5 &&
            wall.top < 0 && wall.bottom > innerHeight;
        }, [width, height, focused], { timeout: 5000 });
      }
      // Simulate a software keyboard that leaves the layout viewport unchanged.
      const offset = await phone.evaluate(() => {
        const pane = document.querySelector('.foreground');
        pane.scrollTop = pane.scrollHeight;
        Object.defineProperty(visualViewport, 'height', { configurable: true, value: 500 });
        visualViewport.dispatchEvent(new Event('resize'));
        return scrollY;
      });
      await phone.waitForFunction(([focused, offset]) => {
        const box = focused.getBoundingClientRect();
        return innerHeight === 844 && scrollY === offset && document.activeElement === focused &&
          box.top >= 5 && box.bottom <= 495;
      }, [focused, offset], { timeout: 5000 });
      await phone.evaluate(() => {
        delete visualViewport.height;
        visualViewport.dispatchEvent(new Event('resize'));
      });
      await phone.waitForFunction(() => document.querySelector('.foreground').clientHeight === 844);
      await phone.close();
    }
    console.log(`${engine.name()} passed`);
  } finally {
    await browser.close();
  }
}
