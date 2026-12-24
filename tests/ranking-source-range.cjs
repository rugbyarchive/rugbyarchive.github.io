const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

async function check(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: 850 }, locale: 'en-US', reducedMotion: 'reduce',
    isMobile: width < 700, hasTouch: width < 700,
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(18000);
  await page.route(/cloudflareinsights|formspree/, r => r.abort());
  const snap = () => page.evaluate(() => {
    const notice = document.querySelector('#source-notice');
    return {
      source: window.__TM.state().source,
      date: document.querySelector('#datebox').value,
      text: notice.textContent,
      shown: notice.getBoundingClientRect().width > 2 && notice.getBoundingClientRect().height > 2,
      status: notice.getAttribute('role'),
      hash: location.hash,
      copy: new URL(window.RUGBY_RANKING_URL()).hash,
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
    };
  });
  const waitFor = source => page.waitForFunction(s => window.__TM?.state().source === s, source);
  const choose = async source => {
    await page.locator('#f-source [data-v=' + source + ']').click();
    await waitFor(source);
    return snap();
  };
  try {
    await page.goto(process.env.SITE_URL + 'rankings.html#source=archive&date=1999-12-31');
    await waitFor('archive');
    const date = page.locator('#datebox');
    if (!await date.isVisible()) await page.locator('#time-travel-toggle').click();
    const initial = await snap();
    const first = await choose('world');
    await page.goBack();
    await waitFor('archive');
    const restored = await snap();
    await page.goForward();
    await waitFor('world');
    const forward = await snap();
    await choose('archive');
    await date.fill('1999-12-31');
    await date.press('Tab');
    await choose('world');
    await page.locator('#next').click();
    const stepped = await snap();
    const sameDate = await choose('archive');
    await page.locator('#today').click();
    const latest = await snap();
    const official = await choose('world');
    const archive = await choose('archive');
    const samples = { initial, first, restored, forward, stepped, sameDate, latest, official, archive };
    assert.equal(initial.date, '1999-12-31');
    assert.equal(first.date, '2003-10-06');
    assert.equal(first.status, 'status');
    assert.equal(restored.date, initial.date);
    assert.equal(forward.date, first.date);
    assert.notEqual(stepped.date, first.date);
    assert.equal(sameDate.date, stepped.date);
    assert.equal(archive.date, latest.date);
    for (const state of Object.values(samples)) {
      assert.equal(state.copy, state.hash);
      assert.equal(state.overflow, false);
    }
    assert.deepEqual(errors, []);
    assert.equal(first.shown, true);
    assert.match(first.text, /World Rugby rankings shown for 6 Oct 2003.*first.*31 Dec 1999/i);
    for (const view of [restored, forward, stepped, sameDate]) assert.equal(view.shown, false);
    for (const change of [official, archive]) {
      assert.equal(change.shown, latest.date !== official.date);
      if (change.shown) assert.match(change.text, /latest/i);
    }
    return { width, ...samples };
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  const results = [];
  try {
    for (const width of [320, 390, 1440]) results.push(await check(browser, width));
    if (process.env.RANGE_PROOF) fs.writeFileSync(process.env.RANGE_PROOF, JSON.stringify(results, null, 2));
    console.log('Rankings source date ranges passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
