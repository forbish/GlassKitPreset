import assert from 'node:assert/strict';

export async function checkFile(page) {
  await page.evaluate(() => {
    const group = document.createElement('div');
    group.id = 'upload-test';
    group.style.setProperty('--glasskit-preset-tint', 'rgba(100, 50, 30, 0.2)');
    group.innerHTML = '<input class="glass-input" aria-label="Upload" type="file" multiple><input type="file" hidden>';
    document.body.append(group);
  });
  const fixture = page.locator('#upload-test');
  const input = fixture.getByLabel('Upload');
  for (const theme of ['light', 'dark']) {
    await fixture.evaluate((group, theme) => { group.dataset.theme = theme; }, theme);
    await input.focus();
    assert.ok(await input.evaluate(el => {
      const button = getComputedStyle(el, '::file-selector-button');
      return el.matches(':focus') && button.color === getComputedStyle(el).color &&
        button.backgroundColor === 'rgba(100, 50, 30, 0.2)' &&
        button.cursor === 'pointer' && el.offsetWidth <= el.parentElement.clientWidth &&
        !el.nextElementSibling.offsetWidth;
    }));
  }
  const name = 'sample'.repeat(20) + '.txt';
  await input.setInputFiles([name, 'second.txt'].map(name => ({
    name, mimeType: 'text/plain', buffer: Buffer.from('test'),
  })));
  assert.deepEqual(await input.evaluate(el => [...el.files].map(file => file.name)), [name, 'second.txt']);
  await fixture.evaluate(group => {
    group.dataset.surface = 'solid';
    group.firstElementChild.disabled = true;
  });
  assert.ok(await input.evaluate(el => {
    const button = getComputedStyle(el, '::file-selector-button');
    return el.matches(':disabled') && button.cursor === 'not-allowed' && button.backgroundImage === 'none';
  }));
  await fixture.evaluate(group => group.remove());
}
