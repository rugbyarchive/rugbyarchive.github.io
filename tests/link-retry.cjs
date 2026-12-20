const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const target = 'AUS-RSA-2021-09-11-001';
const legacy = 'AUS-RSA-2021-09-12-001';
const base = process.env.SITE_URL;
assert(base);

async function check(browser, width, scenario) {
  const mobile = width < 700;
  const page = await browser.newPage({
    viewport: { width, height: 885 }, hasTouch: mobile, isMobile: mobile,
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(20000);
  await page.addInitScript(t => localStorage.setItem('rugby-theme', t), mobile ? 'terminal' : 'light');
  await page.route(/cloudflareinsights|formspree/, route => route.abort());

  // The first request fails. Hold the second while filters redraw the notice.
  let ready, release, requests = 0;
  const waiting = new Promise(resolve => { ready = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  await page.route(/legacy-match-links\.js/, async route => {
    const attempt = ++requests;
    if (attempt === 1) return route.abort();
    if (attempt === 2) {
      ready(true);
      await gate;
      if (scenario === 'twice') return route.abort();
    }
    return route.continue();
  });

  const use = element => mobile ? element.tap() : element.press('Enter');
  const retry = page.getByRole('button', { name: 'Try again' });
  const warn = page.locator('#chipset .fchip.warn');
  const chips = page.locator('#chipset [data-chip]');
  const charts = page.locator('[data-result-view="charts"]');
  const panel = page.locator(mobile ? 'dialog.mobile-match[open]' : '#tablebody .drawer:visible').first();
  try {
    await page.goto(base + 'index.html#team=France&yearFrom=1750&yearTo=1751&match=' + legacy,
      { waitUntil: 'domcontentloaded' });
    await retry.waitFor();
    assert((await retry.boundingBox()).height >= 44);
    await use(retry);
    assert(await Promise.race([waiting, page.waitForTimeout(9000).then(() => false)]));
    assert.equal(await retry.getAttribute('aria-disabled'), 'true');
    if (mobile) {
      const r = await retry.boundingBox();
      await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    } else await page.keyboard.press('Enter');
    if (scenario === 'clear') {
      await use(page.locator('#chipclear'));
    } else {
      await use(chips.filter({ hasText: '1750' }));
      if (scenario === 'available') await use(chips.first());
      await use(charts);
      await page.waitForFunction(() => window.FilterCharts.chartState().mode === 'charts');
    }
    const focused = await page.evaluateHandle(() => document.activeElement);
    release();
    if (scenario === 'twice') {
      await warn.getByText('The older match-link lookup could not load.', { exact: true }).waitFor();
      assert.notEqual(await retry.getAttribute('aria-disabled'), 'true');
      assert(await page.evaluate(el => el === document.activeElement, focused));
      await use(retry);
    }
    await page.waitForFunction(() => !!window.RUGBY_MATCH_ID_ALIASES);
    assert.equal(requests, scenario === 'twice' ? 3 : 2);
    assert.equal(await panel.count(), 0);
    if (scenario === 'clear') {
      assert.equal(await warn.count(), 0);
      assert.equal(new URL(page.url()).hash, '');
    } else {
      const available = scenario === 'available';
      const action = available
        ? warn.getByRole('button', { name: 'Show linked match' })
        : warn.getByRole('link', { name: 'Show match without filters' });
      await action.waitFor();
      assert.equal(await page.evaluate(() => window.FilterCharts.chartState().mode), 'charts');
      if (scenario !== 'twice') assert(await page.evaluate(el => el === document.activeElement, focused));
      assert.equal(await warn.count(), 1);
      assert.equal(await warn.getAttribute('role'), 'status');
      assert((await action.boundingBox()).height >= 44);
      if (!available) assert.equal(await action.getAttribute('href'), '#match=' + target);
      if (!mobile) {
        await action.focus();
        assert(await action.evaluate(el => el === document.activeElement));
      }
      await use(action);
      await panel.waitFor();
      assert((await panel.locator('.copylink').first().getAttribute('data-link')).endsWith('#match=' + target));
      if (mobile) await page.getByRole('button', { name: 'Back to matches' }).tap();
      else await page.keyboard.press('Enter');
      await panel.waitFor({ state: 'hidden' });
      await page.waitForFunction(id => document.activeElement.id === 'exp-' + id, target);
      assert.equal(new URL(page.url()).hash, '');
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
    console.log('PASS retry', width, scenario, requests);
  } finally {
    release();
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1280]) {
      for (const scenario of ['hidden', 'available', 'twice', 'clear']) {
        await check(browser, width, scenario);
      }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
