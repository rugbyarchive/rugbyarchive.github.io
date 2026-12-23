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
      ['1994-05-16', '', 'BMU-MTQ-1994-05-16-001', 'Date and opponent under review'],
      ['2023-12-17', 'Scotland', 'SLE-GIN-2023-12-17-001', 'Winner and date under review'],
      ['1994-05-18', 'Wales', 'BMU-TTO-1994-05-17-001', 'Date and team under review'],
    ]) {
      await p.evaluate((s) => __TM.set(s), { date, find });
      const review = p.locator('#k-recent a.recent-review');
      assert.equal(await review.count(), 1);
      assert.equal(await review.getAttribute('href'), 'index.html#match=' + match);
      assert.equal(await review.innerText(), title);
      assert((await review.getAttribute('aria-label')).startsWith(title + ' · '));
    }
    // Adjudicated results now have corrected scores and no outstanding review.
    for (const [date, result] of [
      ['1929-07-06', 'Australia 9–8 New Zealand'],
      ['1991-10-19', 'France 10–19 England'],
      ['1991-10-26', 'Scotland 6–9 England'],
    ]) {
      await p.evaluate(date => __TM.set({ date, find: '' }), date);
      assert((await p.locator('#k-recent').innerText()).includes(result));
      assert.equal(await p.locator('#k-recent a.recent-review').count(), 0);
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
    // Follow the links visitors actually get. Unknown year parameters
    // silently returned the Lions' entire history on the original link.
    for (const width of [390, 1440]) {
      await p.setViewportSize({width, height: 900});
      await p.goto(url + 'about.html');
      const examples = await p.evaluate(() => {
        const link = text => [...document.links].find(a => a.textContent.trim() === text).href;
        return [link('1993 Lions tour'), link('disputed Sierra Leone v Guinea result'), link('rankings replay')];
      });
      await p.goto(examples[0]);
      await p.waitForFunction(() => !!window.__ARCHIVE);
      const results = await p.evaluate(() => __ARCHIVE.rowsOut(10000));
      assert.equal(results.length, 13);
      assert(results.every(x => /^1993-/.test(x) && x.includes('Lions')));
      assert.equal(results.filter(x => x.includes(' New Zealand ' ) && !x.includes('Maoris')).length, 3);
      await p.goto(examples[1]);
      const summary = p.locator('#comparison-reviews summary');
      await summary.waitFor();
      assert.match(await summary.innerText(), /1 match under review/i);
      await summary.click();
      const link = p.locator('#comparison-reviews a[href*="SLE-GIN-2023-12-17-001"]').filter({hasText:'Sierra Leone v Guinea'});
      await link.waitFor();
      assert.match(await link.innerText(), /Sierra Leone v Guinea/);
      await p.goto(examples[2]);
      const warning = p.locator('#k-recent a.recent-review');
      await warning.waitFor({state:'attached'});
      const context = p.locator('#tmcontext:not([open]) > summary');
      if (await context.count()) await context.click();
      await warning.waitFor();
      assert.equal(await warning.getAttribute('href'), 'index.html#match=BMU-MTQ-1994-05-16-001');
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
