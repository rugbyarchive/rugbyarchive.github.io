// The permanent key predates a date correction. All three published link formats must still agree.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.SITE_URL;
const canonical = 'ROU-URY-2022-11-12-001';
const corrected = 'ROU-URY-2022-11-13-001';
const oldRow = '916'; // Fixed pre-migration bookmark. Never derive it from the current ordering.

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, isMobile: width === 390 });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      for (const id of [canonical, corrected, oldRow]) {
        await page.goto(base + 'index.html#match=' + id);
        const drawer = page.locator('.drawer:visible').first();
        await drawer.getByText('Match ID: ' + canonical + '.', { exact: true }).waitFor();
        const sources = drawer.locator('a[href*="rugbyromania.ro/"]');
        await sources.nth(1).waitFor({ state: 'attached' });
        const text = await drawer.innerText();
        assert.match(text, /13:30 \(local\)/);
        assert.match(text, /Sunday 13 November/);
        assert.match(text, /Early notices advertised 12 November/);
        assert.equal(await drawer.locator('a.report-link').getAttribute('href'), 'report.html?match=' + canonical);
        assert.equal(await drawer.locator('.copylink').getAttribute('data-link'), '/index.html#match=' + canonical);
        assert.equal(await sources.count(), 2);
        assert.equal(await page.locator('.fchip.warn').count(), 0);
        const records = await page.evaluate(ids => {
          const { fields, rows } = window.RUGBY_DATA;
          const keys = ['match_id', 'date', 'home_score', 'away_score'].map(k => fields.indexOf(k));
          return rows.filter(row => ids.includes(row[keys[0]])).map(row => keys.map(k => row[k]));
        }, [canonical, corrected]);
        assert.deepEqual(records, [[canonical, '2022-11-13', 16, 21]]);
        await page.goto(base + 'report.html?match=' + id);
        await page.waitForFunction(key => document.querySelector('#report-id')?.value === key, canonical);
        assert.match(await page.locator('#report-fixture').inputValue(), /^2022-11-13 .*Romania 16.21 Uruguay$/);
        assert.equal(await page.locator('#report-back').getAttribute('href'), new URL('index.html#match=' + canonical, base).href);
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('PASS one Romania v Uruguay result on 13 November 2022, three incoming links and correction forms at both widths. No submissions.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
