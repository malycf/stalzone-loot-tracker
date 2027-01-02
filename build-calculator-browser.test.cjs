'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const EXBO_TEST_COMMIT = '516f784d1ddc3e69b3d7311424383a32751b914d';
async function stubDatabaseVersion(page) {
  await page.route('https://api.github.com/repos/EXBO-Studio/stalzone-database/commits/main', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ sha: EXBO_TEST_COMMIT, commit: { committer: { date: '2026-12-23T00:00:00Z' } } })
  }));
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  try {
    await stubDatabaseVersion(page);
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.locator('a[href="build-calculator.html"]').click();
    await page.waitForURL('**/build-calculator.html');
    await page.waitForFunction(() => Number(document.querySelector('#catalogCount')?.textContent) > 0, { timeout: 30000 });
    assert.match(await page.locator('#status').textContent(), /Załadowano bazę/);
    const databaseVersion = await page.locator('#dbVersion').textContent();
    assert.match(databaseVersion, /Wersja bazy EXBO: [0-9a-f]{12} ·/);
    assert.match(await page.locator('#dbVersion').getAttribute('title'), /Pełny commit EXBO: [0-9a-f]{40}/);

    // Armor has its own level control and the setting survives save/reload.
    await page.locator('#search').fill('Rigel Exoarmor');
    const armorRow = page.locator('.item').filter({ hasText: 'Rigel Exoarmor' }).first();
    await armorRow.locator('button[data-add]').click();
    await page.locator('#armor-level').waitFor();
    await page.locator('#armor-level').fill('5');
    await page.locator('#armor-level').dispatchEvent('input');
    await page.locator('#armor-level').dispatchEvent('change');
    assert.equal(await page.locator('#armor-level').inputValue(), '5');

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
    assert.match(totals, /Stamina/i);
    assert.match(totals, /17,22/);
    assert.match(totals, /21,14/);
    assert.match(totals, /Bullet resistance/i);
    assert.match(totals, /Capacity/i);
    assert.match(totals, /Inner protection/i);
    assert.match(totals, /Frost/i);
    const staminaRow = page.locator('#totals .final-stat').filter({ hasText: 'Stamina' }).first();
    assert.match(await staminaRow.locator('b').getAttribute('class'), /beneficial/);
    const frostRow = page.locator('#totals .final-stat').filter({ hasText: 'Frost' }).first();
    assert.match(await frostRow.locator('b').getAttribute('class'), /harmful/);

    const quality = page.locator('[data-quality="0"]');
    await quality.evaluate(el => {
      el.value = '150';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    assert.equal(await quality.inputValue(), '150');
    const adjustedTotals = await page.locator('#totals').innerText();
    assert.match(adjustedTotals, /14,05/);
    assert.match(adjustedTotals, /17,41/);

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
    await page.locator('#chosen').getByText('Rigel Exoarmor', { exact: false }).waitFor();
    await page.locator('#armor-level').waitFor();
    assert.equal(await page.locator('#armor-level').inputValue(), '5');
    await page.locator('#chosen').getByText('Cycle', { exact: true }).waitFor();
    await page.locator('#chosen').getByText('Sheaf Container', { exact: true }).waitFor();
    await page.locator('#supplies').getByText('Chocolate Ice Cream', { exact: true }).waitFor();

    await page.setViewportSize({ width: 390, height: 844 });
    const widths = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: window.innerWidth }));
    assert.ok(widths.body <= widths.viewport + 2, `Mobile layout overflows: ${JSON.stringify(widths)}`);

    // Corrupt inventory JSON must remain untouched when the inventory toggle is used.
    const corrupt = await browser.newPage();
    await stubDatabaseVersion(corrupt);
    await corrupt.addInitScript(() => localStorage.setItem('sz-build-inventory', '{broken-json'));
    await corrupt.goto(`${BASE_URL}/build-calculator.html`, { waitUntil: 'domcontentloaded' });
    await corrupt.waitForFunction(() => Number(document.querySelector('#catalogCount')?.textContent) > 0, { timeout: 30000 });
    await corrupt.locator('#categoryTabs button[data-category="artefact"]').click();
    await corrupt.locator('#search').fill('Cycle');
    const corruptRow = corrupt.locator('.item').filter({ hasText: 'Cycle' }).first();
    await corruptRow.locator('button[data-own]').click();
    assert.match(await corrupt.locator('#status').textContent(), /Dane ekwipunku są uszkodzone/);
    assert.equal(await corrupt.evaluate(() => localStorage.getItem('sz-build-inventory')), '{broken-json');
    assert.match(await corrupt.locator('.item').filter({ hasText: 'Cycle' }).first().locator('button[data-own]').innerText(), /＋ MAM/i);
    await corrupt.close();

    assert.deepEqual(pageErrors, [], `Browser runtime errors: ${pageErrors.join('; ')}`);
    process.stdout.write('Build Lab browser checks passed: catalogue, armor level persistence, artifact/container math, sliders, consumables, local save/load and corrupt-storage protection.\n');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
