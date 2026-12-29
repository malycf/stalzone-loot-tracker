'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  try {
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.locator('a[href="build-calculator.html"]').click();
    await page.waitForURL('**/build-calculator.html');
    await page.waitForFunction(() => Number(document.querySelector('#catalogCount')?.textContent) > 0, { timeout: 30000 });
    assert.match(await page.locator('#status').textContent(), /Database loaded/);

    // Artefacts can be selected before a container; this is a common build-planning flow.
    await page.locator('#categoryTabs button[data-category="artefact"]').click();
    await page.locator('#search').fill('Cycle');
    const cycleRow = page.locator('.item').filter({ hasText: 'Cycle' }).first();
    await cycleRow.locator('button[data-add]').click();
    await page.locator('#chosen').getByText('Cycle', { exact: true }).waitFor();
    assert.match(await page.locator('#slotInfo').textContent(), /temporary limit: 10 artifacts/);

    await page.locator('#categoryTabs button[data-category="backpack-container"]').click();
    await page.locator('#search').fill('Sheaf Container');
    const containerRow = page.locator('.item').filter({ hasText: 'Sheaf Container' }).first();
    await containerRow.locator('button[data-add]').click();
    await page.locator('#chosen').getByText('Sheaf Container', { exact: true }).waitFor();
    assert.match(await page.locator('#effectiveness').textContent(), /97/);
    assert.match(await page.locator('#inner').textContent(), /60/);
    const totals = await page.locator('#totals').innerText();
    assert.match(totals, /Stamina/);
    assert.match(totals, /22,22/);
    assert.match(totals, /26,14/);

    const quality = page.locator('[data-quality="0"]');
    await quality.evaluate(el => {
      el.value = '150';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.locator('[data-quality-value="0"]').getByText('150%', { exact: true }).waitFor();
    const adjustedTotals = await page.locator('#totals').innerText();
    assert.match(adjustedTotals, /19,05/);
    assert.match(adjustedTotals, /22,41/);

    await page.locator('#categoryTabs button[data-category="buffs"]').click();
    await page.locator('#search').fill('Chocolate Ice Cream');
    const foodRow = page.locator('.item').filter({ hasText: 'Chocolate Ice Cream' }).first();
    await foodRow.locator('button[data-add]').click();
    await page.locator('#supplies').getByText('Chocolate Ice Cream', { exact: true }).waitFor();
    assert.match(await page.locator('#supplies').innerText(), /Mobility/);
    assert.match(await page.locator('#supplies').innerText(), /30 min/);

    await page.locator('#buildName').fill('Browser QA Build');
    await page.locator('#save').click();
    await page.locator('#saved').getByText('Browser QA Build').waitFor();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Number(document.querySelector('#catalogCount')?.textContent) > 0, { timeout: 30000 });
    await page.locator('#saved').getByText('Browser QA Build').waitFor();
    await page.locator('#saved button[data-load="0"]').click();
    await page.locator('#chosen').getByText('Cycle', { exact: true }).waitFor();
    await page.locator('#chosen').getByText('Sheaf Container', { exact: true }).waitFor();
    await page.locator('#supplies').getByText('Chocolate Ice Cream', { exact: true }).waitFor();

    await page.setViewportSize({ width: 390, height: 844 });
    const widths = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: window.innerWidth }));
    assert.ok(widths.body <= widths.viewport + 2, `Mobile layout overflows: ${JSON.stringify(widths)}`);

    // Corrupt inventory JSON must remain untouched when the inventory toggle is used.
    const corrupt = await browser.newPage();
    await corrupt.addInitScript(() => localStorage.setItem('sz-build-inventory', '{broken-json'));
    await corrupt.goto(`${BASE_URL}/build-calculator.html`, { waitUntil: 'domcontentloaded' });
    await corrupt.waitForFunction(() => Number(document.querySelector('#catalogCount')?.textContent) >= 400, { timeout: 30000 });
    await corrupt.locator('#categoryTabs button[data-category="artefact"]').click();
    await corrupt.locator('#search').fill('Cycle');
    const corruptRow = corrupt.locator('.item').filter({ hasText: 'Cycle' }).first();
    await corruptRow.locator('button[data-own]').click();
    assert.match(await corrupt.locator('#status').textContent(), /Inventory data is corrupted/);
    assert.equal(await corrupt.evaluate(() => localStorage.getItem('sz-build-inventory')), '{broken-json');
    assert.match(await corrupt.locator('.item').filter({ hasText: 'Cycle' }).first().locator('button[data-own]').innerText(), /＋ Owned/);
    await corrupt.close();

    assert.deepEqual(pageErrors, [], `Browser runtime errors: ${pageErrors.join('; ')}`);
    process.stdout.write('Build Lab browser checks passed: catalogue, artifact/container math, sliders, consumables, local save/load, mobile layout and corrupt-storage protection.\n');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
