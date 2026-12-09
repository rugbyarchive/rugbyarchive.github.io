const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const baseline = process.env.ROW_ORDER_BASELINE ? JSON.parse(fs.readFileSync(process.env.ROW_ORDER_BASELINE, 'utf8')) : null;
  try {
    for (const width of [390, 1440]) {
      const p = await browser.newPage({ viewport: { width, height: 900 } });
      await p.goto(process.env.SITE_URL + 'index.html#sort=row&dir=1');
      await p.waitForFunction(() => window.__ARCHIVE);
      assert.equal(await p.evaluate(() => RUGBY_DATA.fields.includes('excel_row')), false);
      const actual = await p.evaluate(() => __ARCHIVE.rowsOut(RUGBY_DATA.rows.length));
      if (baseline) assert.deepEqual(actual, baseline, 'Legacy record-order sort must retain every fixture position');
      await p.evaluate(() => __ARCHIVE.setFilters({sort:'row',dir:-1}));
      assert.deepEqual(await p.evaluate(() => __ARCHIVE.rowsOut(RUGBY_DATA.rows.length)), actual.slice().reverse());
      const ids = await p.locator('#tablebody .expbtn').evaluateAll(es => es.map(e => e.id));
      assert.equal(new Set(ids).size, ids.length);
      assert(ids.length > 0 && ids.every(id => /^exp-.+-\d{4}-\d{2}-\d{2}-\d+$/.test(id)));
      const first = p.locator('#tablebody .expbtn').first();
      const expected = await first.getAttribute('id');
      await first.click();
      if (width < 700) {
        await p.locator('dialog.mobile-match[open]').waitFor();
        await p.locator('.mobile-match-head button').click();
      } else await first.click();
      assert.equal(await p.evaluate(() => document.activeElement.id), expected);
      await p.close();
    }
    console.log('PASS compact archive: no worksheet addresses, exact legacy sort reversal, stable unique detail IDs and focus return at390/1440' + (baseline ? '; all pre-change fixture positions compared' : ''));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
