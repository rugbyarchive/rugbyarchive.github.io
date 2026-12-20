const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = process.env.SITE_URL;
const canonical = 'AUS-RSA-2021-09-11-001';
const legacy = 'AUS-RSA-2021-09-12-001';
assert(base);

async function check(browser, width, charts, id) {
  const mobile = width <= 700;
  const page = await browser.newPage({
    viewport: { width, height: 780 }, isMobile: mobile, hasTouch: mobile,
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/cloudflareinsights|formspree/, route => route.abort());
  page.setDefaultTimeout(16000);
  const source = base + 'index.html?via=share#team=France&match=' + id;
  const match = base + 'index.html?via=share#match=' + canonical;
  const action = page.getByRole('link', { name: 'Show match without filters' });
  const panel = page.locator(mobile ? 'dialog.mobile-match[open]' : '#tablebody .drawer:visible').first();
  const use = el => mobile ? el.tap() : el.press('Enter');
  const chartState = () => page.evaluate(() => window.FilterCharts.chartState());
  try {
    await page.goto(source, { waitUntil: 'domcontentloaded' });
    await action.waitFor();
    if (charts) {
      await use(page.locator('[data-result-view="charts"]'));
      await page.locator('#chart-group').selectOption('1');
      await page.locator('#chart-metric').selectOption('points');
      await page.locator('#chart-period').selectOption('1');
    }
    const before = await chartState();
    assert.equal(before.mode, charts ? 'charts' : 'matches');
    if (charts) assert(Number.isInteger(before.period));
    await action.evaluate(el => {
      el.addEventListener('click', event => event.preventDefault(), { once: true });
      el.dispatchEvent(new MouseEvent('click', { ctrlKey: true, cancelable: true, bubbles: true }));
    });
    assert(await page.evaluate(() => !history.state?.archiveReturn));

    async function verifyMatch() {
      await panel.waitFor();
      assert.equal(page.url(), match);
      assert((await panel.locator('.copylink').first().getAttribute('data-link')).endsWith('#match=' + canonical));
    }
    async function backToSearch() {
      await page.goBack({ waitUntil: 'commit' });
      await action.waitFor();
      await panel.waitFor({ state: 'hidden' });
      await page.waitForFunction(() => {
        const el = document.querySelector('#chipset [data-pending-match] a');
        return el && el === document.activeElement;
      });
      assert.equal(page.url(), source);
      assert.equal(await page.locator('#f-team').inputValue(), 'France');
      assert(await action.evaluate(el => {
        const r = el.getBoundingClientRect();
        return r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1;
      }));
      assert.equal((await chartState()).mode, before.mode);
      if (charts) assert.deepEqual(await chartState(), before);
    }

    await use(action);
    await verifyMatch();
    await backToSearch();
    await page.goForward({ waitUntil: 'commit' });
    await verifyMatch();
    await backToSearch();

    await use(action);
    await verifyMatch();
    if (mobile) await page.getByRole('button', { name: 'Back to matches' }).tap();
    else await page.keyboard.press('Enter');
    await panel.waitFor({ state: 'hidden' });
    await backToSearch();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await action.waitFor();
    assert.equal(page.url(), source);
    assert.equal((await chartState()).mode, 'matches');
    assert.deepEqual(errors, []);
    console.log('PASS filtered Back', width, before.mode, id);
  } finally {
    await page.close();
  }
}

// A zero-result search also offers a recovery link. Respect a reader who
// has already moved to another control before the next frame.
async function emptySearch(browser, width) {
  const mobile = width === 390;
  const page = await browser.newPage({
    viewport: { width, height: 800 }, isMobile: mobile, hasTouch: mobile,
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/cloudflareinsights|formspree/, route => route.abort());
  page.setDefaultTimeout(16000);
  const source = base + 'index.html#yearFrom=1750&yearTo=1751&match=' + canonical;
  const action = page.getByRole('link', { name: 'Show match without filters' });
  const use = el => mobile ? el.tap() : el.press('Enter');
  try {
    await page.goto(source, { waitUntil: 'domcontentloaded' });
    for (const move of [false, true]) {
      await action.waitFor();
      await use(action);
      await page.locator(mobile ? 'dialog.mobile-match[open]' : '#tablebody .drawer:visible').first().waitFor();
      if (move) {
        await page.evaluate(() => window.addEventListener('hashchange', () => {
          document.getElementById('chipclear').focus();
        }, { once: true }));
      }
      await page.goBack({ waitUntil: 'commit' });
      await action.waitFor();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const focused = move ? page.locator('#chipclear') : action;
      assert(await focused.evaluate(el => el === document.activeElement));
      assert.equal(page.url(), source);
      assert.equal(await page.locator('#chipset .fchip.warn').count(), 1);
      assert.equal(await page.locator('dialog.mobile-match[open]').count(), 0);
    }
    assert.deepEqual(errors, []);
    console.log('PASS empty Back', width);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1280]) await emptySearch(browser, width);
    for (const width of [390, 1280, 700, 1440]) {
      for (const charts of [false, true]) {
        await check(browser, width, charts, width === 390 || width === 1280 ? legacy : canonical);
      }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
