const { chromium } = require('playwright');
const { fork } = require('node:child_process');
const assert = require('node:assert/strict');
(async () => {
  let server, b;
  try {
    let url = process.env.SITE_URL;
    if (!url) {
      server = fork(require('node:path').join(__dirname, 'server.cjs'));
      url = await new Promise((r) => server.once('message', r));
    }
    b = await chromium.launch({ channel: 'msedge' });
    const p = await b.newPage();
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    await p.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (t) => {
            window.copiedViewLink = t;
          },
        },
      }),
    );
    // A keyboard retry must leave focus on a visible control on either outcome.
    const retryPage = await b.newPage({ viewport: { width: 390, height: 830 } });
    await retryPage.route(/cloudflareinsights|formspree/, (route) => route.abort());
    await retryPage.route(/rankings-official[.]js/, (route) => route.abort(), { times: 2 });
    await retryPage.goto(url + 'rankings.html');
    await retryPage.waitForFunction(() => window.__TM);
    const worldButton = retryPage.locator('#f-source [data-v="world"]');
    const retryButton = retryPage.locator('#official-status button');
    await worldButton.press('Enter');
    await retryButton.waitFor({ state: 'visible' });
    await retryButton.press('Enter');
    await retryButton.waitFor({ state: 'visible' });
    assert(await worldButton.evaluate((el) => document.activeElement === el));
    await retryPage.keyboard.press('Tab');
    assert(await retryButton.evaluate((el) => document.activeElement === el));
    await retryPage.keyboard.press('Enter');
    await retryPage.waitForFunction(() => __TM.state().source === 'world');
    assert(await worldButton.evaluate((el) => document.activeElement === el));
    await retryPage.close();
    await p.goto(url + 'rankings.html');
    await p.waitForFunction(() => window.__TM);
    await p.locator('#datebox').fill('2022-11-19');
    await p.locator('#datebox').dispatchEvent('change');
    assert(p.url().includes('date=2022-11-19'));
    await p.selectOption('#step-unit', 'match');
    await p.locator('#previous').click();
    await p.locator('.tmoptions summary').click();
    await p.locator('#f-dormant button[data-v="show"]').click();
    await p.locator('#f-find').fill('New');
    await p.locator('#tablehead [data-key="rating"]').click();
    const before = await p.evaluate(() => ({
      state: { ...__TM.state() },
      view: __TM.view(),
    }));
    assert(p.url().includes('after='));
    await p.locator('#copy-view-link').click();
    const copied = await p.evaluate(() => copiedViewLink);
    assert.equal(copied, p.url());
    await p.reload();
    await p.waitForFunction(() => window.__TM);
    const after = await p.evaluate(() => ({
      state: { ...__TM.state() },
      view: __TM.view(),
    }));
    for (const k of [
      'source',
      'unit',
      'cursor',
      'find',
      'dormant',
      'day',
      'sort',
      'dir',
    ])
      assert.equal(after.state[k], before.state[k], k);
    assert.deepEqual(after.view, before.view);
    const retained = p.url();
    const old = await p.evaluate(() => __TM.top(12));
    await p.evaluate(() => (location.hash = 'source=world&date=2026-02-30'));
    await p.locator('#ranking-link-notice').waitFor({ state: 'visible' });
    assert.deepEqual(await p.evaluate(() => __TM.top(12)), old);
    assert.equal(p.url(), retained);
    await p.evaluate(() => document.getElementById('copy-view-link').click());
    assert.equal(await p.evaluate(() => window.copiedViewLink), retained);
    // History can now contain two consecutive copies of the retained URL.
    // The rejection belongs to the attempted navigation only.
    await p.goBack();
    await p.locator('#ranking-link-notice').waitFor({ state: 'hidden' });
    assert.equal(p.url(), retained);
    assert.deepEqual(await p.evaluate(() => __TM.top(12)), old);
    await p.goForward();
    assert.equal(p.url(), retained);
    assert.deepEqual(await p.evaluate(() => __TM.top(12)), old);
    assert.equal(await p.locator('#ranking-link-notice').isVisible(), false);
    // A delayed snapshot must not overwrite a later rejected link.
    let release;
    const pending = new Promise((resolve) => { release = resolve; });
    const official = /rankings-official\.js/;
    await p.route(official, async (route) => {
      await pending;
      await route.continue();
    });
    const loading = p.waitForRequest(official);
    await p.evaluate(() => (location.hash = 'source=world&date=2020-10-05&find=Italy'));
    await loading;
    await p.evaluate(() => (location.hash = 'source=world&date=2020-02-30'));
    await p.waitForFunction((saved) => location.href === saved, retained);
    release();
    await p.waitForFunction(() => window.RUGBY_OFFICIAL?.snapshots);
    await p.unroute(official);
    assert.equal(await p.evaluate(() => __TM.state().source), 'archive');
    assert.deepEqual(await p.evaluate(() => __TM.top(12)), old);
    await p.click('#f-source button[data-v="world"]');
    await p.waitForFunction(() => __TM.state().source === 'world');
    const worldURL = p.url();
    await p.goBack();
    await p.waitForFunction(() => __TM.state().source === 'archive');
    assert.equal(p.url(), retained);
    assert.deepEqual(await p.evaluate(() => __TM.top(12)), old);
    await p.goForward();
    await p.waitForFunction(() => __TM.state().source === 'world');
    assert.equal(p.url(), worldURL);
    await p.goto(url + 'rankings.html#source=world');
    await p.waitForFunction(
      () => window.__TM && __TM.state().source === 'world',
    );
    assert.equal(
      await p.locator('#datebox').inputValue(),
      await p.evaluate(() => {
        const d = RUGBY_RANKINGS,
          w = RUGBY_OFFICIAL.snapshots;
        return new Date(Date.parse(d.epoch) + w.at(-1)[0] * 86400000)
          .toISOString()
          .slice(0, 10);
      }),
    );
    for (const source of ['archive', 'world']) {
      await p.goto(url + 'rankings.html?step=' + source + '#source=' + source +
        '&date=2022-11-21&find=France&unit=match');
      await p.waitForFunction((key) => window.__TM?.state().source === key, source);
      const label = p.locator('#step-status');
      assert.match(await label.textContent(), /No .*matches on this date/);
      await p.click('#previous');
      assert.equal(await p.inputValue('#datebox'), '2022-11-20');
      assert.match(await label.textContent(), /After match 1 of 1/);
      await p.click('#previous');
      await p.click('#previous');
      const step = await label.textContent();
      assert.match(step, /After match 8 of 9/);
      assert(new URLSearchParams(new URL(p.url()).hash.slice(1)).has('after'));
      await p.reload();
      await p.waitForFunction((key) => window.__TM?.state().source === key, source);
      assert.equal(await label.textContent(), step);
      assert.equal(await p.inputValue('#f-find'), 'France');
      await p.selectOption('#step-unit', 'day');
      await p.fill('#datebox', '2022-11-21');
      await p.dispatchEvent('#datebox', 'change');
      await p.click('#previous');
      assert.equal(await p.inputValue('#datebox'), '2022-11-20');
    }
    // The first World Rugby matchday has four fixtures but no preceding matchday.
    await p.fill('#datebox', '2003-10-06');
    await p.dispatchEvent('#datebox', 'change');
    assert(await p.isDisabled('#previous'));
    await p.click('#next');
    assert.equal(await p.inputValue('#datebox'), '2003-10-08');
    assert(await p.isDisabled('#previous'));
    await p.selectOption('#step-unit', 'match');
    assert(await p.isEnabled('#previous'));
    await p.click('#previous');
    assert.match(await p.textContent('#step-status'), /After match 3 of 4/);
    await p.selectOption('#step-unit', 'day');
    assert(await p.isDisabled('#previous'));
    await p.goto(url + 'rankings.html?latest=1#source=world');
    await p.waitForFunction(() => window.__TM?.state().source === 'world');
    const world = await p.evaluate(() => __TM.top(10));
    await p.reload();
    await p.waitForFunction(
      () => window.__TM && __TM.state().source === 'world',
    );
    assert.deepEqual(await p.evaluate(() => __TM.top(10)), world);
    for (const [file, hook] of [
      ['index', '__ARCHIVE'],
      ['head-to-head', '__H2H'],
      ['scoring', '__SC'],
      ['rankings', '__TM'],
    ]) {
      // An empty Head to Head selection cannot be shared. Test its disabled
      // state first, then use an actual selection for both clipboard paths.
      if (file === 'head-to-head') {
        await p.goto(url + 'head-to-head.html');
        await p.waitForFunction(() => !!window.__H2H);
        assert(await p.locator('#copy-view-link').isDisabled());
        await p.goto(url + 'head-to-head.html#a=France&b=Japan');
      } else await p.goto(url + file + '.html');
      await p.waitForFunction((h) => window[h], hook);
      if (file === 'rankings') await p.locator('.tmoptions summary').click();
      await p.locator('#copy-view-link').click();
      assert.equal(await p.evaluate(() => copiedViewLink), p.url());
      await p.evaluate(
        () =>
          (navigator.clipboard.writeText = async () => {
            throw Error('denied');
          }),
      );
      await p.locator('#copy-view-link').click();
      const fallback = p.getByRole('textbox', {
        name: 'Link to this view',
        exact: true,
      });
      assert.equal(await fallback.inputValue(), p.url());
      assert(await fallback.isVisible());
      for (const width of [320, 390, 1440]) {
        await p.setViewportSize({ width, height: 900 });
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
          file + ' clipboard fallback ' + width,
        );
      }
      await p.getByRole('button', { name: 'Close link', exact: true }).click();
      assert.equal(
        await p.evaluate(() => document.activeElement.id),
        'copy-view-link',
      );
    }
    console.log(
      'PASS rankings sharing: date/source/filter/sort and same-day match step round-trip; latest official default and reload; invalid calendar link preserves view and share URL, including during a delayed source request; Back and Forward restore the chosen view; four copy controls and clipboard-denial fallback',
    );
  } finally {
    if (b) await b.close();
    if (server) server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
