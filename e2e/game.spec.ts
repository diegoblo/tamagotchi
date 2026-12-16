import { test, expect } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(error => error.message)).toEqual([]);
});

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#room')).toHaveAttribute('data-scene', 'studio');
});

test('theme, both rooms, saved furniture and tree descent', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.click('#theme');
  await page.selectOption('#room-choice', 'corner');
  await expect(page.locator('[data-decor-object="cat-tree"]')).toBeVisible();
  const cat = page.locator('#pet-wrap');
  await expect(cat).toHaveAttribute('data-in-tree-basket', 'true', { timeout: 16000 });
  await page.click('[data-care=rest]');
  await expect(cat).not.toHaveAttribute('data-in-tree-basket', 'true');
  await expect(cat).toHaveAttribute('data-perched', 'true');
  await expect(cat).not.toHaveAttribute('data-perched', 'true');
  await page.click('#decorate');
  await expect(page.locator('#decor-carrier')).toBeVisible();
  await page.click('[data-decor-group=winter]');
  await page.locator('#decor-catalog button').first().press('Enter');
  await page.click('#decor-save');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#room-choice')).toHaveValue('corner');
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('nolan-de-bolsillo.v1')!));
  expect(save.cornerStyle.pieces).toHaveLength(8);
});

test('cares, litter, illness and vet', async ({ page }) => {
  await page.evaluate(() => {
    const key = 'nolan-de-bolsillo.v1';
    const save = JSON.parse(localStorage.getItem(key)!);
    save.litter.since = Date.now() - 28 * 3600000;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.reload();
  await page.click('#clean');
  await page.locator('.litter-drop').first().click();
  await expect(page.locator('#value-clean')).toHaveText('33%');
  await page.click('#vet');
  await expect(page.locator('#value-clean')).toHaveText('100%');
  await page.click('[data-care=food]');
  await page.locator('[data-food=salmon]').press('Enter');
  await page.locator('#care-target').press('Enter');
  await expect(page.locator('#value-food')).toHaveText('100%');
  for (const care of ['brush', 'love', 'play', 'rest']) {
    await page.click('[data-care=' + care + ']');
    await page.locator('#care-target').press('Enter');
    const meter = care === 'brush' ? 'love' : care;
    await expect(page.locator('#value-' + meter)).toHaveText('100%');
  }
  await page.click('[data-care=rest]');
  await expect(page.locator('#rest-label')).toHaveText('Siesta');
});

test('drawings and Polaroids can be pinned, downloaded and unpinned', async ({ page }) => {
  await page.click('#camera');
  await page.click('[data-dialog=drawing]');
  await page.click('#sketch');
  await page.click('[data-hang-drawing]');
  await page.keyboard.press('Escape');
  await page.click('[data-dialog=album]');
  await page.click('.photo .button');
  const download = page.waitForEvent('download');
  await page.click('.photo .icon-button');
  expect((await download).suggestedFilename()).toMatch(/^nolan-.*\.png$/);
  await page.reload();
  await page.click('#desk-gallery');
  await expect(page.locator('.photo')).toHaveCount(2);
  await page.locator('.photo .button').first().click();
  await expect(page.locator('.photo')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.click('[data-dialog=drawings]');
  await expect(page.locator('.photo img')).toBeVisible();
});

test('mobile arcade, persistent stars, audio and offline restart', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#sound');
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-dialog=arcade]');
  await page.click('.flight-area');
  await page.click('[data-game=memory]');
  await page.click('[data-start]');
  const pad = page.locator('.arcade-pad.lit');
  await pad.waitFor();
  const label = await pad.getAttribute('aria-label');
  await page.getByRole('button', { name: label!, exact: true }).click();
  await expect(page.locator('[data-game-status]')).toContainText('ronda 2');
  await page.click('[data-game=stars]');
  await page.click('[data-hint]');
  await page.click('.star-grid .hint');
  await expect(page.locator('[data-hint]')).toHaveText('Siguiente');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.reload();
  await page.click('[data-dialog=arcade]');
  await page.click('[data-game=stars]');
  await expect(page.locator('.flight-info')).toContainText('Cielo 2');
});

test('sync through the local Worker preserves separate guest and account saves', async ({ page }) => {
  await page.click('#account');
  await page.click('[data-create-code]');
  const code = await page.inputValue('#device-code');
  await page.keyboard.press('Escape');
  await page.click('#camera');
  await page.click('#account');
  await page.click('[data-save-now]');
  await expect(page.locator('#account-status')).toHaveText('Partida sincronizada');
  await page.click('[data-sign-out]');
  await expect(page.locator('#album-count')).toHaveText('Guarda su primera foto');
  await page.fill('input[name=code]', code);
  await page.click('.account-form button');
  await expect(page.locator('#album-count')).toHaveText('1 recuerdo');
});
