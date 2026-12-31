import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core');
const css = process.argv[2];
const previewUrl = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173/';
const assetPath = (path) => new URL(path, previewUrl).pathname;
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({ executablePath: process.env[`PLAYWRIGHT_${engine.name().toUpperCase()}_EXECUTABLE`] });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
    if (css) {
      await page.route('**/dist/glasskit-preset.css', async (route) => {
        await route.fulfill({ body: await readFile(css), contentType: 'text/css' });
      });
    }
    const renderer = page.waitForResponse(response => new URL(response.url()).pathname === assetPath('canyon-flow/canyon-flow.js'));
    await page.goto(previewUrl);
    assert.equal((await renderer).status(), 200);
    const frame = page.frameLocator('#preset-preview');
    const card = frame.locator('article').first();
    const nested = frame.locator('.glass-card--nested');
    const filter = (element) => element.evaluate(node => getComputedStyle(node).backdropFilter || getComputedStyle(node).webkitBackdropFilter);
    if (await card.evaluate(() => matchMedia("(prefers-reduced-transparency: reduce)").matches)) {
      assert.equal(await filter(card), "none");
      // Windows WebKit can report Reduce Transparency with no supported emulation API.
      const stylesheet = await readFile(css ?? "dist/glasskit-preset.css", "utf8");
      await (await page.locator('#preset-preview').elementHandle()).contentFrame().then(preset => preset.addStyleTag({ content: stylesheet
        .replaceAll("not all and (prefers-reduced-transparency: reduce)", "all")
        .replaceAll("(prefers-reduced-transparency: reduce)", "(min-width: 100000px)") }));
      console.log(`${engine.name()} reduced transparency passed; simulating the glass preference`);
    }
    assert.match(await filter(card), /^blur\(10px\).*brightness\(1\.2\).*saturate\(1\.5\)/);
    assert.match(await filter(nested), /^blur\(2\.5px\)/);
    assert.match(await card.evaluate(node => getComputedStyle(node).backgroundImage), /15%|0\.15/);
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
    for (const stops of [[15, 9, 4, 0], [18, 12, 7, 3]]) {
      for (const [surface, blur] of [[card, 10], [compactCard, 5], [nested, 2.5]]) {
        const glow = await surface.evaluate(node => {
          const style = getComputedStyle(node);
          const canvas = node.ownerDocument.createElement('canvas');
          canvas.width = canvas.height = 1;
          const context = canvas.getContext('2d');
          const alpha = ['top', 'mid', 'low', 'bottom'].map(stop => {
            context.clearRect(0, 0, 1, 1);
            context.fillStyle = style.getPropertyValue(`--gl-card-glow-${stop}`);
            context.fillRect(0, 0, 1, 1);
            return Math.round(context.getImageData(0, 0, 1, 1).data[3] * 100 / 255);
          });
          return { alpha, image: style.backgroundImage };
        });
        assert.deepEqual(glow.alpha, stops);
        assert.match(glow.image, /\) 0%, .*\) 25%, .*\) 55%, .*\) 100%\)/);
        assert.match(await filter(surface), new RegExp(`^blur\\(${blur}px\\)`));
      }
      assert.equal(await background(stockTint), 'rgba(56, 138, 122, 0.14)');
      assert.equal(await background(presetTint), await background(stockTint));
      const opposite = stops[0] === 15 ? 'dark' : 'light';
      await card.evaluate((node, theme) => { node.dataset.theme = theme; }, opposite);
      assert.match(await filter(card), opposite === 'dark' ? /brightness\(0\.804\)/ : /brightness\(1\.2\)/);
      assert.match(await card.evaluate(node => getComputedStyle(node).backgroundImage),
        opposite === 'dark' ? /18%|0\.18/ : /15%|0\.15/);
      await card.evaluate(node => { delete node.dataset.theme; });
      await compact.click();
      assert.match(await filter(card), /^blur\(5px\)/);
      await compact.click();
      await theme.click();
    }
    const stockFilter = await filter(stock);
    await page.locator('#blur').fill('14');
    assert.match(await filter(card), /^blur\(14px\)/);
    assert.equal(await filter(stock), stockFilter);
    await page.locator('#blur').fill('10');
    await page.getByRole('button', { name: 'Dark theme' }).click();
    assert.match(await filter(card), /brightness\(0\.804\)/);
    assert.equal(await stock.evaluate(node => node.ownerDocument.documentElement.dataset.theme), 'dark');
    assert.equal(await nested.evaluate(node => getComputedStyle(node).getPropertyValue('--gl-in-glass-white').trim()), '100%');
    assert.equal(await nested.evaluate(node => getComputedStyle(node).getPropertyValue('--gl-in-glass-shade').trim()), 'transparent');
    const backdrop = element => element.evaluate(node => {
      const terrain = node.ownerDocument.querySelector('.canyon-flow');
      return [terrain.dataset.config, getComputedStyle(terrain).backgroundImage];
    });
    assert.deepEqual(await backdrop(card), await backdrop(stock));
    assert.notEqual((await backdrop(stock))[1], 'none');
    assert.equal(await page.locator('#top').inputValue(), '18');
    await page.locator('#top').fill('32');
    await page.locator('#saturation').fill('175');
    assert.match(await card.evaluate(node => getComputedStyle(node).backgroundImage), /32%|0\.32/);
    assert.match(await filter(card), /saturate\(1\.75\)/);
    await page.getByRole('button', { name: 'Dark theme' }).click();
    assert.equal(await page.locator('#top').inputValue(), '15');
    await page.getByRole('button', { name: 'Dark theme' }).click();
    assert.equal(await page.locator('#top').inputValue(), '32');
    await page.getByRole('button', { name: 'Reset tuning' }).click();
    assert.equal(await page.locator('#top').inputValue(), '18');
    assert.match(await filter(card), /saturate\(1\.5\)/);
    await page.getByLabel('View', { exact: true }).selectOption('stock');
    assert.equal(await page.locator('#preset-preview').isVisible(), false);
    assert.equal(await page.locator('#stock-preview').isVisible(), true);
    await page.getByLabel('View', { exact: true }).selectOption('both');
    await page.getByLabel('Preview width', { exact: true }).selectOption('phone');
    assert.equal((await page.locator('#glasskit-preset').boundingBox()).width, 390);
    assert.equal((await page.locator('#stock-preview').boundingBox()).width, 390);
    assert.match(await filter(card), /^blur\(5px\)/);
    await page.getByLabel('Preview width', { exact: true }).selectOption('actual');
    assert.equal(await card.evaluate(node => node.ownerDocument.defaultView.innerWidth),
      await page.locator('#glasskit-preset').evaluate(node => node.clientWidth));
    await page.getByLabel('Preview width', { exact: true }).selectOption('auto');
    assert.match(await card.evaluate(node => getComputedStyle(node).backgroundImage), /18%|0\.18/);
    await page.getByText('Compact controls').click();
    assert.match(await filter(card), /^blur\(5px\)/);
    await page.getByText('Compact controls').click();
    await page.setViewportSize({ width: 320, height: 720 });
    await page.waitForFunction(() => document.querySelector('#preset-preview').contentWindow.innerWidth <= 320);
    assert.match(await filter(card), /^blur\(5px\)/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    const trigger = frame.getByRole('button', { name: 'Open details' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    assert.equal(await frame.getByRole('dialog').count(), 1);
    await page.keyboard.press('Escape');
    assert.equal(await frame.getByRole('dialog').count(), 0);
    assert.equal(await trigger.evaluate(node => node.ownerDocument.activeElement === node), true);
    if (engine === chromium) {
      await page.emulateMedia({ forcedColors: 'active' });
      for (const dark of [true, false]) {
        assert.equal(await theme.getAttribute('aria-pressed'), String(dark));
        for (const surface of [card, compactCard, nested]) {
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
    console.log(`${engine.name()} passed`);
  } finally {
    await browser.close();
  }
}
