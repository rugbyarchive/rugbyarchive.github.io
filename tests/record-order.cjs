const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
(async () => {
  const context = { window: {} };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '../assets/record-order.js'), 'utf8'),
    context,
  );
  const prefer = context.window.RUGBY_RECORD_ORDER.prefer;
  const fields = { date: 0, match_id: 1 };
  const early = ['1974-06-08', 'A'];
  const late = ['2009-07-04', 'B'];
  assert(prefer(19, early, 19, late, fields));
  assert(!prefer(19, late, 19, early, fields));
  assert(prefer(20, late, 19, early, fields));
  assert(!prefer(18, early, 19, late, fields));
  assert(prefer(19, ['1974-06-08', 'A'], 19, ['1974-06-08', 'Z'], fields));
  assert(!prefer(19, early, 19, early, fields));
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.route(/cloudflareinsights|formspree/, (r) => r.abort());
      await page.goto(process.env.SITE_URL + 'index.html');
      await page.waitForFunction(() => window.__ARCHIVE);
      const result = await page.evaluate(() => {
        const d = RUGBY_DATA,
          f = Object.fromEntries(d.fields.map((x, i) => [x, i]));
        const team = d.lookups.teams.find(
          (t) => /Lions/.test(t) && /British/.test(t),
        );
        if (!team) throw Error('Lions name missing');
        const results = [];
        for (const sort of ['date', 'margin', 'home']) {
          for (const dir of [-1, 1]) {
            __ARCHIVE.setFilters({ team, opp: 'South Africa', sort, dir });
            const a = __ARCHIVE.stats();
            results.push([
              a.bigWin.r[f.date],
              a.bigLoss.r[f.date],
              a.highest.r[f.date],
            ]);
          }
        }
        return { team, results };
      });
      assert.match(result.results[0][0], /^1974-/);
      result.results.forEach((r) =>
        assert.deepEqual(
          r,
          result.results[0],
          'Record choices must not depend on table sorting',
        ),
      );
      await page.goto(process.env.SITE_URL + 'head-to-head.html');
      await page.waitForFunction(() => window.__H2H);
      await page.evaluate(
        (team) => __H2H.set({ a: team, b: 'South Africa' }),
        result.team,
      );
      const cards = await page.locator('#h2h-cards').innerText();
      assert(cards.includes('1974'), 'Lions record agrees with archive');
      for (const [index, label] of [
        'Biggest win — ' + result.team,
        'Biggest win — South Africa',
        'Highest scoring',
      ].entries()) {
        const date = result.results[0][index];
        const expected =
          Number(date.slice(8)) +
          ' ' +
          [
            'Jan',
            'Feb',
            'Mar',
            'Apr',
            'May',
            'Jun',
            'Jul',
            'Aug',
            'Sep',
            'Oct',
            'Nov',
            'Dec',
          ][Number(date.slice(5, 7)) - 1] +
          ' ' +
          date.slice(0, 4);
        const card = page
          .locator('#h2h-cards .card')
          .filter({ has: page.locator('.card-label', { hasText: label }) });
        assert(
          (await card.innerText()).includes(expected),
          label + ' dates agree across tools',
        );
      }
      assert(
        (await page.locator('body').innerText()).includes(
          'Tied match records show the earliest recorded date.',
        ),
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log(
    'PASS record order: tied win, defeat and total choices remain stable across sorts; earliest Lions record agrees across tools on desktop and phone; same-day IDs deterministic.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
