const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1440]) {
      for (const asset of [
        'data/archive-data-web.js', 'assets/app.js', 'assets/insights.js',
        'assets/filter-charts.js', 'assets/ranking-records.js', 'assets/record-order.js',
      ]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.route('**/' + asset + '*', async (route) => {
          const response = await route.fetch();
          await route.fulfill({ response, headers: { ...response.headers(), 'cache-control': 'max-age=600' }, body: 'window.MIXED_RELEASE_EXECUTED=true;\n' + await response.text() });
        });
        await page.goto(process.env.SITE_URL + 'index.html#team=France');
        await page.locator('#release-error').waitFor();
        assert.equal(await page.evaluate(() => window.MIXED_RELEASE_EXECUTED), undefined);
        assert(await page.locator('#app').isHidden());
        assert.equal(await page.evaluate(() => typeof window.__ARCHIVE), 'undefined', asset);
        assert.deepEqual(errors, [], asset);
        await page.unroute('**/' + asset + '*');
        await page.getByRole('button', { name: 'Refresh page', exact: true }).click();
        await page.waitForFunction(() => window.__ARCHIVE && !document.querySelector('#app').hidden);
        assert.equal(new URL(page.url()).hash, '#team=France');
        assert(new URL(page.url()).searchParams.has('reload'));
        assert.equal(await page.locator('#release-error').count(), 0);
        assert.deepEqual(errors, [], asset);
        await page.close();
      }
      // A failed tie-break helper must stop the first render on rivalry links too.
      {
        const rivalry = await browser.newPage({ viewport: { width, height: 900 } });
        const errors = [];
        rivalry.on('pageerror', (error) => errors.push(error.message));
        await rivalry.route('**/assets/record-order.js*', (route) => route.abort());
        await rivalry.goto(process.env.SITE_URL + 'head-to-head.html#a=France&b=New%20Zealand');
        await rivalry.locator('#release-error').waitFor();
        assert(await rivalry.locator('#app').isHidden());
        assert.equal(await rivalry.evaluate(() => typeof window.__H2H), 'undefined');
        assert.deepEqual(errors, []);
        await rivalry.unroute('**/assets/record-order.js*');
        await rivalry.getByRole('button', { name: 'Refresh page', exact: true }).click();
        await rivalry.waitForFunction(() => window.__H2H && !document.querySelector('#app').hidden);
        const filters = new URLSearchParams(new URL(rivalry.url()).hash.slice(1));
        assert.equal(filters.get('a'), 'France');
        assert.equal(filters.get('b'), 'New Zealand');
        assert.equal(await rivalry.locator('#release-error').count(), 0);
        assert.deepEqual(errors, []);
        await rivalry.close();
      }
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.route('**/data/rankings-official.js*', async (route) => {
        const response = await route.fetch();
        await route.fulfill({ response, headers: { ...response.headers(), 'cache-control': 'max-age=600' }, body: 'window.MIXED_RELEASE_EXECUTED=true;\n' + await response.text() });
      });
      await page.goto(process.env.SITE_URL + 'rankings.html');
      await page.waitForFunction(() => window.__TM);
      await page.locator('#f-source [data-v="world"]').click();
      await page.locator('#official-status button').waitFor();
      assert.equal(await page.evaluate(() => window.MIXED_RELEASE_EXECUTED), undefined);
      assert.equal(await page.evaluate(() => window.RUGBY_OFFICIAL), undefined);
      assert.equal(await page.evaluate(() => window.__TM.state().source), 'archive');
      assert(await page.locator('#app').isVisible());
      await page.unroute('**/data/rankings-official.js*');
      await page.locator('#official-status button').click();
      await page.waitForFunction(() => window.__TM.state().source === 'world');
      assert.equal(await page.locator('#release-error').count(), 0);
      await page.close();
    }
    const unlisted = await browser.newPage();
    await unlisted.goto(process.env.SITE_URL + 'rankings.html');
    await unlisted.waitForFunction(() => window.__TM);
    let unlistedRequests = 0;
    await unlisted.route(/\/(?:toString|constructor|__proto__|data\/unlisted\.js)$/, (route) => {
      unlistedRequests++;
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.UNLISTED_EXECUTED=true;' });
    });
    await unlisted.evaluate(() => {
      const el = document.getElementById('release-integrity'), map = JSON.parse(el.textContent);
      map['data/unlisted.js'] = 'invalid-integrity'; el.textContent = JSON.stringify(map);
    });
    for (const name of ['toString', 'constructor', '__proto__', 'data/unlisted.js']) {
      const rejected = await unlisted.evaluate(async (name) => {
        try { await RUGBY_LOAD(name); return false; } catch (_) { return true; }
      }, name);
      assert(rejected, name + ' must be rejected before a request');
    }
    assert.equal(unlistedRequests, 0);
    assert.equal(await unlisted.evaluate(() => window.UNLISTED_EXECUTED), undefined);
    await unlisted.close();
    console.log('PASS release compatibility: mismatched code, core data and optional data cannot execute; refresh preserves filters; optional retry recovers on phone/desktop');
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
