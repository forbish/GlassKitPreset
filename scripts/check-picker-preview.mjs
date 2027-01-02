import assert from 'node:assert/strict';

export async function checkPickerPreview(page) {
  await page.evaluate(async () => {
    const { mountColourPicker } = await import('/controls.mjs');
    const host = document.createElement('div');
    const button = document.createElement('button');
    document.body.append(host);
    host.append(button);
    button.value = '#123abc';
    mountColourPicker(button, 'Preview test');
    button.events = [];
    host.addEventListener('glasskit-preview', event => button.events.push(event.detail));
    for (const type of ['input', 'change']) {
      button.addEventListener(type, () => button.events.push(type));
    }
  });
  const trigger = page.getByRole('button', { name: 'Preview test' });
  const dialog = page.locator('dialog[aria-label="Preview test"]');
  const hex = dialog.getByRole('textbox');
  const events = () => trigger.evaluate(button => button.events.splice(0));
  await trigger.click();
  await hex.fill('invalid');
  assert.deepEqual(await events(), []);
  await hex.fill('FF0000');
  await dialog.getByRole('slider').first().fill('120');
  assert.deepEqual(await events(), [
    { value: '#ff0000', cancelled: false },
    { value: '#00ff00', cancelled: false },
  ]);
  assert.equal(await trigger.evaluate(button => button.value), '#123abc');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await events(), [{ value: '#123abc', cancelled: true }]);

  await trigger.click();
  await hex.fill('#abc123');
  await hex.press('Enter');
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await events(), [{ value: '#abc123', cancelled: false }, 'input', 'change']);
  assert.equal(await trigger.textContent(), '#abc123');

  await trigger.click();
  await hex.fill('#112233');
  await hex.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await events(), [
    { value: '#112233', cancelled: false },
    { value: '#abc123', cancelled: true },
  ]);
  assert.equal(await trigger.textContent(), '#abc123');

  await trigger.click();
  await hex.fill('#ddeeff');
  await trigger.evaluate(button => {
    document.querySelector('dialog[open]').close();
    button.click();
  });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await events(), [
    { value: '#ddeeff', cancelled: false },
    { value: '#abc123', cancelled: true },
  ]);
}
