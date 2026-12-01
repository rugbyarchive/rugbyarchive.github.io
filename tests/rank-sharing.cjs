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
    const old = await p.evaluate(() => __TM.top(12));
    await p.evaluate(() => (location.hash = 'source=world&date=2026-02-30'));
    await p.locator('#ranking-link-notice').waitFor({ state: 'visible' });
    assert.deepEqual(await p.evaluate(() => __TM.top(12)), old);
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
      await p.goto(url + file + '.html');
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
      'PASS rankings sharing: date/source/filter/sort and same-day match step round-trip; latest official default and reload; invalid calendar link preserves view with alert; four copy controls and clipboard-denial fallback',
    );
  } finally {
    if (b) await b.close();
    if (server) server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
