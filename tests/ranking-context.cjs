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
    b = await chromium.launch({ channel: 'msedge', headless: true });
    const p = await b.newPage();
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    await p.goto(url + 'rankings.html');
    await p.waitForFunction(() => window.__TM);
    // Use the last matchday that changed ratings, even if the requested
    // date or searched team differs from the fixture on that card.
    for (const [date, find, match, title] of [
      ['1929-07-06', '', 'AUS-NZL-1929-07-06-001', 'Result and ground under review'],
      ['1991-10-19', 'Scotland', 'ENG-FRA-1991-10-19-001', 'Home side under review'],
      ['1994-05-18', 'Wales', 'BMU-TTO-1994-05-17-001', 'Date and team under review'],
    ]) {
      await p.evaluate((s) => __TM.set(s), { date, find });
      const review = p.locator('#k-recent a.recent-review');
      assert.equal(await review.count(), 1);
      assert.equal(await review.getAttribute('href'), 'index.html#match=' + match);
      assert.equal(await review.innerText(), title);
      assert((await review.getAttribute('aria-label')).startsWith(title + ' · '));
    }
    await p.evaluate(() => __TM.set({ date: '2024-03-16', find: '' }));
    assert.equal(await p.locator('#k-recent a.recent-review').count(), 0);
    for (const date of ['1918-06-01', '1943-06-01', '1946-06-01']) {
      await p.evaluate((date) => __TM.set({ date }), date);
      assert.match(
        await p.locator('#rulenote').innerText(),
        /Wartime interruption/,
      );
      assert.match(
        await p.locator('#rulenote').innerText(),
        /Match-detail ranks always include idle/,
      );
    }
    await p.evaluate(() => __TM.set({ date: '2022-11-12' }));
    assert(
      !/Wartime interruption/.test(await p.locator('#rulenote').innerText()),
    );
    await p.goto(url + 'index.html');
    await p.waitForFunction(() => window.__ARCHIVE);
    assert.match(
      await p.evaluate(() => __ARCHIVE.matchDetail(0).html),
      /pre-match ranks include idle sides/,
    );
    // The accessible name comes from the visible text. Confirm it on the
    // actual sort control and check that the sort criterion remains clear.
    const score = p.getByRole('button', {name: /^Score$/i}).and(p.locator('button[data-key=margin]'));
    assert.equal(await score.count(), 1);
    assert.match(await score.getAttribute('title'), /winning margin/i);
    await p.goto(url + 'index.html#match=RSA-FRA-2026-11-29-001');
    await p.waitForFunction(
      () => window.__ARCHIVE && __ARCHIVE.linkedRow() >= 0,
    );
    // Linking the row and fetching its sources are separate asynchronous steps.
    const evidenceLinks = p
      .locator('.drawer:visible')
      .filter({hasText:'Match ID: RSA-FRA-2026-11-29-001.'})
      .locator('.match-evidence a');
    await evidenceLinks.first().waitFor({state:'visible'});
    const heights = await evidenceLinks.evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect().height),
    );
    assert(heights.length && heights.every((h) => h >= 24));
    await p.goto(url + 'head-to-head.html');
    await p.waitForFunction(() => window.__H2H);
    assert.equal(
      await p.locator('#swap').getAttribute('aria-label'),
      'Swap teams',
    );
    for (const width of [320, 390, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      await p.goto(url + 'about.html');
      if (await p.locator('.mobile-menu summary').isVisible())
        await p.locator('.mobile-menu summary').click();
      for (const theme of ['terminal', 'light']) {
        await p.locator('button[data-theme="' + theme + '"]').click();
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          width + ' ' + theme,
        );
        assert.match(
          await p.locator('main').innerText(),
          /During wartime interruptions/,
        );
      }
    }
    console.log(
      'PASS ranking context: pre-match/all-side versus selected-step/active ranks explained; wartime warning clears outside era; About fits 320/390/1440 in both themes',
    );
  } finally {
    if (b) await b.close();
    if (server) server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
