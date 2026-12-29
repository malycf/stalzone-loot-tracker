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
    assert.match(await page.locator('#status').textContent(), /Załadowano bazę/);

    // Every catalogue category must be alphabetically sorted by the displayed English item name.
    for (const category of ['armor', 'backpack-container', 'artefact', 'buffs']) {
      await page.locator(`#categoryTabs button[data-category="${category}"]`).click();
      await page.locator('#search').fill('');
      const names = await page.locator('#items .item-copy strong').allTextContents();
      assert.ok(names.length > 1, `Expected catalogue items in ${category}`);
      const sorted = [...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
      assert.deepEqual(names, sorted, `Items in ${category} are not sorted A–Z`);
    }

    // Artefacts can be selected before a container; this is a common build-planning flow.
    await page.locator('#categoryTabs button[data-category="artefact"]').click();
    await page.locator('#search').fill('Cycle');
    const cycleRow = page.locator('.item').filter({ hasText: 'Cycle' }).first();
    await cycleRow.locator('button[data-add]').click();
    await page.locator('#chosen').getByText('Cycle', { exact: true }).waitFor();
    assert.match(await page.locator('#slotInfo').textContent(), /tymczasowy limit:? 10 artefaktów/);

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

    // Armor upgrade control: plus/minus, manual entry and save/load persistence.
    await page.locator('#categoryTabs button[data-category="armor"]').click();
    await page.locator('#search').fill('');
    const armorRow = page.locator('.item').first();
    const armorName = await armorRow.locator('.item-copy strong').innerText();
    await armorRow.locator('button[data-add]').click();
    await page.locator('#armor-level').waitFor();
    await page.locator('button[data-armor-level-step][data-step="1"]').click();
    assert.equal(await page.locator('#armor-level').inputValue(), '1');
    await page.locator('button[data-armor-level-step][data-step="-1"]').click();
    assert.equal(await page.locator('#armor-level').inputValue(), '0');
    await page.locator('#armor-level').fill('7');
    await page.locator('#armor-level').dispatchEvent('change');
    assert.equal(await page.locator('#armor-level').inputValue(), '7');
    assert.match(await page.locator('#chosen').innerText(), /Poziom \+7/);

    await page.locator('#buildName').fill('Browser QA Build');
    await page.locator('#save').click();
    await page.locator('#saved').getByText('Browser QA Build').waitFor();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Number(document.querySelector('#catalogCount')?.textContent) > 0, { timeout: 30000 });
    await page.locator('#saved').getByText('Browser QA Build').waitFor();
    await page.locator('#saved button[data-load="0"]').click();
    await page.locator('#chosen').getByText('Cycle', { exact: true }).waitFor();
    await page.locator('#chosen').getByText('Sheaf Container', { exact: true }).waitFor();
    await page.locator('#chosen').getByText(armorName, { exact: true }).waitFor();
    assert.equal(await page.locator('#armor-level').inputValue(), '7');
    await page.locator('#supplies').getByText('Chocolate Ice Cream', { exact: true }).waitFor();

    await page.setViewportSize({ width: 390, height: 844 });
    const widths = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: window.innerWidth }));
    assert.ok(widths.body <= widths.viewport + 2, `Mobile layout overflows: ${JSON.stringify(widths)}`);

    // Corrupt inventory JSON must remain untouched when the inventory toggle is used.
    const corrupt = await browser.newPage();
    await corrupt.addInitScript(() => localStorage.setItem('sz-build-inventory', '{broken-json'));
    await corrupt.goto(`${BASE_URL}/build-calculator.html`, { waitUntil: 'domcontentloaded' });
    await corrupt.waitForFunction(() => Number(document.querySelector('#catalogCount')?.textContent) > 0, { timeout: 30000 });
    await corrupt.locator('#categoryTabs button[data-category="artefact"]').click();
    await corrupt.locator('#search').fill('Cycle');
    const corruptRow = corrupt.locator('.item').filter({ hasText: 'Cycle' }).first();
    await corruptRow.locator('button[data-own]').click();
    assert.match(await corrupt.locator('#status').textContent(), /Dane ekwipunku są uszkodzone/);
    assert.equal(await corrupt.evaluate(() => localStorage.getItem('sz-build-inventory')), '{broken-json');
    assert.match(await corrupt.locator('.item').filter({ hasText: 'Cycle' }).first().locator('button[data-own]').innerText(), /＋ Mam/);
    await corrupt.close();

    assert.deepEqual(pageErrors, [], `Browser runtime errors: ${pageErrors.join('; ')}`);
    process.stdout.write('Build Lab browser checks passed: alphabetical sorting in all categories, armor upgrade controls and persistence, artifact/container math, consumables, local save/load, mobile layout and corrupt-storage protection.\n');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
