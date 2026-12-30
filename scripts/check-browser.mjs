import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const css = process.argv[2] ?? 'dist/alpine-clear.css';
const routes = {
  '/': ['showcase/index.html', 'text/html'],
  '/showcase.css': ['showcase/showcase.css', 'text/css'],
  '/showcase.js': ['showcase/showcase.js', 'text/javascript'],
  '/dist/alpine-clear.css': [css, 'text/css'],
};
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({ executablePath: process.env[`PLAYWRIGHT_${engine.name().toUpperCase()}_EXECUTABLE`] });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
    await page.route('https://showcase.test/**', async (route) => {
      const resource = routes[new URL(route.request().url()).pathname];
      if (!resource) return route.abort();
      await route.fulfill({ body: await readFile(resource[0]), contentType: resource[1] });
    });
    await page.goto('https://showcase.test/');
    const card = page.locator('#alpine article').first();
    const nested = page.locator('#alpine .glass-card--nested');
    const filter = (element) => element.evaluate(node => getComputedStyle(node).backdropFilter || getComputedStyle(node).webkitBackdropFilter);
    if (await page.evaluate(() => matchMedia("(prefers-reduced-transparency: reduce)").matches)) {
      assert.equal(await filter(card), "none");
      // Windows WebKit can report Reduce Transparency with no supported emulation API.
      const stylesheet = await readFile(css, "utf8");
      await page.addStyleTag({ content: stylesheet
        .replaceAll("not all and (prefers-reduced-transparency: reduce)", "all")
        .replaceAll("(prefers-reduced-transparency: reduce)", "(min-width: 100000px)") });
      console.log(`${engine.name()} reduced transparency passed; simulating the glass preference`);
    }
    assert.match(await filter(card), /^blur\(10px\).*brightness\(1\.2\).*saturate\(1\.5\)/);
    assert.match(await filter(nested), /^blur\(2\.5px\)/);
    assert.match(await card.evaluate(node => getComputedStyle(node).backgroundImage), /15%|0\.15/);
    const stock = page.locator('#stock article').first();
    const stockFilter = await filter(stock);
    await page.locator('#blur').fill('14');
    assert.match(await filter(card), /^blur\(14px\)/);
    assert.equal(await filter(stock), stockFilter);
    await page.locator('#blur').fill('10');
    await page.getByRole('button', { name: 'Dark theme' }).click();
    assert.match(await filter(card), /brightness\(0\.804\)/);
    assert.match(await card.evaluate(node => getComputedStyle(node).backgroundImage), /18%|0\.18/);
    await page.getByText('Compact controls').click();
    assert.match(await filter(card), /^blur\(5px\)/);
    await page.getByText('Compact controls').click();
    await page.setViewportSize({ width: 320, height: 720 });
    assert.match(await filter(card), /^blur\(5px\)/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await page.getByText('Solid surfaces').click();
    assert.equal(await filter(card), 'none');
    const trigger = page.locator('#alpine').getByRole('button', { name: 'Open details' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.getByRole('dialog').count(), 1);
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.equal(await trigger.evaluate(node => document.activeElement === node), true);
    if (engine === chromium) {
      await page.getByText('Solid surfaces').click();
      await page.emulateMedia({ forcedColors: 'active' });
      assert.equal(await filter(card), 'none');
    }
    console.log(`${engine.name()} passed`);
  } finally {
    await browser.close();
  }
}
