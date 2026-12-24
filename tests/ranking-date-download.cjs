const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

async function exercise(browser, width, path, edit) {
  const page = await browser.newPage({
    viewport: { width, height: 860 }, locale: 'en-US', reducedMotion: 'reduce',
    isMobile: width < 700, hasTouch: width < 700,
  });
  const errors = [];
  const keyboard = page.keyboard;
  let release, entered, downloads = 0;
  const gate = new Promise(resolve => { release = resolve; });
  const waiting = new Promise(resolve => { entered = resolve; });
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(18000);
  await page.route(/cloudflareinsights|formspree/, route => route.abort());
  await page.route('**/data/rankings-official.js*', async route => {
    downloads++;
    entered();
    await gate;
    await route.continue();
  });
  const snap = () => page.evaluate(() => ({
    date: document.querySelector('#datebox').value,
    source: window.__TM.state().source,
    focus: document.activeElement.id,
    hash: location.hash,
    copy: new URL(window.RUGBY_RANKING_URL()).hash,
    message: document.querySelector('#source-notice').textContent,
    overflow: document.documentElement.scrollWidth > innerWidth + 1,
  }));
  try {
    await page.goto(process.env.SITE_URL + 'rankings.html#source=archive&date=2023-12-31&unit=year');
    await page.waitForFunction(() => window.__TM?.state().source === 'archive');
    const date = page.locator('#datebox');
    const world = page.locator('#f-source [data-v=world]');
    if (!await date.isVisible()) await page.locator('#time-travel-toggle').click();
    const initial = await snap();
    if (path === 'link') await page.evaluate(() => { location.hash = 'source=world&date=2024-02-29&unit=year'; });
    else await world.click();
    await page.locator('#official-status').waitFor({ state: 'visible' });
    await waiting;
    await date.focus();
    if (edit === 'year') {
      for (const key of ['ArrowRight', 'ArrowRight', '2', '0']) await keyboard.press(key);
    } else if (edit === 'clear') {
      await keyboard.press('Delete');
    } else if (edit === 'complete') {
      await date.fill('2024-02-29');
    }
    const during = await snap();
    release();
    await page.waitForFunction(() => !!window.RUGBY_OFFICIAL);
    await page.locator('#official-status').waitFor({ state: 'hidden' });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const after = await snap();
    assert.equal(after.focus, 'datebox');
    assert.equal(after.overflow, false);
    assert.equal(after.copy, after.hash);
    if (edit === 'year' || edit === 'clear') {
      assert.equal(during.date, edit === 'year' ? '0020-12-31' : '');
      assert.equal(after.date, during.date);
      assert.equal(after.source, 'archive');
      assert.equal(after.hash, initial.hash);
      assert.match(after.message, /select World Rugby/);
      assert.equal(await page.locator('#source-notice').getAttribute('role'), 'status');
      if (edit === 'year') {
        await keyboard.press('1');
        await keyboard.press('9');
      } else await date.fill('2019-12-31');
      const completed = await snap();
      assert.equal(completed.date, '2019-12-31');
      assert.match(completed.hash, /source=archive&date=2019-12-31/);
      if (width < 700) await world.tap();
      else await world.click();
      await page.waitForFunction(() => window.__TM.state().source === 'world');
      const switched = await snap();
      assert.match(switched.hash, /source=world&date=2019-12-31/);
      assert.equal(switched.date, '2019-12-31');
      assert.equal(switched.hash, switched.copy);
      assert.match(switched.message, /World Rugby rankings shown/);
      await page.goBack();
      await page.waitForFunction(() => window.__TM.state().source === 'archive');
      assert.equal((await snap()).hash, completed.hash);
    } else {
      assert.equal(after.source, edit === 'complete' && path === 'link' ? 'archive' : 'world');
      assert.equal(after.date, edit === 'complete' || path === 'link' ? '2024-02-29' : '2023-12-31');
      assert(after.hash.includes('date=' + after.date));
    }
    assert.equal(downloads, 1);
    assert.deepEqual(errors, []);
    return { width, path, edit, during, after, final: await snap(), downloads };
  } finally {
    release();
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  const results = [];
  try {
    for (const width of [390, 1440]) {
      for (const path of ['button', 'link']) {
        for (const edit of ['year', 'clear', 'complete', 'focus']) {
          results.push(await exercise(browser, width, path, edit));
        }
      }
    }
    if (process.env.DATE_DOWNLOAD_PROOF) fs.writeFileSync(process.env.DATE_DOWNLOAD_PROOF, JSON.stringify(results, null, 2));
    console.log('PASS', results.length, 'date edits during delayed official ranking downloads');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
