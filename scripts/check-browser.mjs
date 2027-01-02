import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fields } from '../showcase/fields.mjs';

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
  const names = await page.locator('#tuning input[type=range]').evaluateAll(inputs =>
    inputs.flatMap(input => input.hasAttribute('data-stop') ? ['light-' + input.id, 'dark-' + input.id] : [input.id]));
  assert.deepEqual(names.sort(), Object.keys(fields).sort());
}

async function checkParity(browser, html) {
  const results = [];
  for (const path of [css || 'dist/glasskit-preset.css', 'dist/configurator.css']) {
    const fixture = await browser.newPage({ reducedMotion: 'reduce' });
    await fixture.setContent('<main data-glasskit-preset>' + html + '</main>');
    await fixture.addStyleTag({ path });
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

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({ executablePath: process.env[`PLAYWRIGHT_${engine.name().toUpperCase()}_EXECUTABLE`] });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 800 }, reducedMotion: 'no-preference' });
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
      for (const [surface, blur] of [[card, defaults.blur], [compactCard, defaults['compact-blur']], [nested, defaults['nested-blur']]]) {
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
      await sameBlur(card, defaults['compact-blur']);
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
    await sameBlur(card, defaults['compact-blur']);
    await page.getByLabel('Preview width', { exact: true }).selectOption('actual');
    assert.equal(await card.evaluate(node => node.ownerDocument.defaultView.innerWidth),
      await page.locator('#glasskit-preset').evaluate(node => node.clientWidth));
    await page.getByLabel('Preview width', { exact: true }).selectOption('auto');
    assert.equal(await alpha(card, 'top'), defaults['dark-top']);
    await page.getByText('Compact controls').click();
    await sameBlur(card, defaults['compact-blur']);
    await page.getByText('Compact controls').click();
    await page.setViewportSize({ width: 320, height: 720 });
    await page.waitForFunction(() => document.querySelector('#preset-preview').contentWindow.innerWidth <= 320);
    await sameBlur(card, defaults['compact-blur']);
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
    assert.equal(await editor.locator('#motion').isVisible(), false);
    assert.equal(await editor.locator('iframe').count(), 0);
    assert.equal(await editor.evaluate(() => document.documentElement.scrollWidth), 320);
    assert.equal(await editor.getByRole('heading', { level: 1 }).innerText(), 'GlassKit Preset Configurator');
    assert.equal(await editor.locator('.gradient-ribbons').getAttribute('data-theme'), 'light');
    assert.notEqual(await editor.locator('.gradient-ribbons').evaluate(node => getComputedStyle(node).backgroundImage), 'none');
    const version = require('../package.json').version;
    assert.match(version, /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/);
    assert.equal((await editor.locator('.signature').textContent()).trim().replace(/\s+/g, ' '), '@forbish - v' + version);
    assert.equal(await editor.locator('header .github').getAttribute('href'), 'https://github.com/forbish/GlassKitPreset');
    assert.equal(await editor.locator('.signature a').getAttribute('href'), 'https://github.com/forbish');
    const panel = editor.locator('#tuning');
    await editor.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const mobileFooter = await editor.locator('.signature').boundingBox();
    const controls = await panel.boundingBox();
    assert.ok(mobileFooter.y > controls.y + controls.height);
    assert.ok(Math.abs(850 - mobileFooter.y - mobileFooter.height - 16) < 1);
    const header = editor.locator('.configurator-header');
    await sameBlur(header, defaults['compact-blur']);
    await sameBlur(panel, defaults['compact-blur']);
    await editor.setViewportSize({ width: 1200, height: 780 });
    const slider = editor.locator('#blur');
    const number = editor.getByRole('spinbutton', { name: 'Desktop blur px' });
    assert.equal(await editor.getByRole('spinbutton').count(), 10);
    assert.equal(await slider.inputValue(), String(defaults.blur));
    await number.fill('14');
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
    assert.ok(await switcher.locator('.moon').isHidden());
    await switcher.click();
    assert.equal(await switcher.getAttribute('aria-pressed'), 'true');
    assert.equal(await editor.locator('.gradient-ribbons').getAttribute('data-theme'), 'dark');
    assert.ok(await switcher.locator('.moon').isVisible());
    assert.ok(await switcher.locator('.sun').isHidden());
    assert.equal(await editor.getByRole('heading', { name: 'Dark gradient' }).count(), 1);
    assert.equal(await editor.locator('#top').inputValue(), String(defaults['dark-top']));
    const exportEvent = editor.waitForEvent('download');
    await exportButton.click();
    const editorDownload = await exportEvent;
    assert.equal(editorDownload.suggestedFilename(), 'preset.json');
    assert.deepEqual(JSON.parse(await readFile(await editorDownload.path(), 'utf8')), { ...defaults, blur: 15 });
    await editor.getByRole('button', { name: 'Reset tuning' }).click();
    assert.equal(await slider.inputValue(), String(defaults.blur));
    assert.equal(await number.inputValue(), String(defaults.blur));
    await editor.reload();
    assert.equal(await switcher.getAttribute('aria-pressed'), 'true');
    await switcher.click();
    await editor.emulateMedia({ colorScheme: 'dark' });
    await editor.locator('html[data-theme="dark"]').waitFor();
    await editor.setViewportSize({ width: 1200, height: 1100 });
    // Compare layout heights independently of the theme button's hover transform.
    const height = locator => locator.evaluate(node => node.offsetHeight);
    assert.equal(await height(editor.locator('header .github')), await height(switcher));
    assert.equal(await height(exportButton), await height(switcher));
    const bubble = await editor.locator('.signature').boundingBox();
    assert.ok(Math.abs(1100 - bubble.y - bubble.height - 16) < 1);
    await editor.emulateMedia({ reducedMotion: 'no-preference' });
    await editor.getByRole('button', { name: 'Pause background' }).click();
    await editor.getByRole('button', { name: 'Resume background' }).click();

    await editor.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage unavailable'); } });
    });
    await editor.reload();
    assert.equal(await switcher.getAttribute('aria-pressed'), 'true');
    await switcher.click();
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
