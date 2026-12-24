const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1440]) {
      const p = await browser.newPage({ viewport: { width, height: 900 } });
      await p.goto(
        process.env.SITE_URL + 'rankings.html#source=archive&date=2022-11-20',
      );
      await p.waitForFunction(() => window.__TM);
      await p.evaluate(() => __TM.set({ find: 'zzzz-no-team' }));
      assert.match(
        await p.locator('#empty').innerText(),
        /No teams match your search/,
      );
      await p.evaluate(() => __TM.set({ find: '', date: '1871-01-01' }));
      assert.match(
        await p.locator('#empty').innerText(),
        /No team has played yet/,
      );
      await p.evaluate(() => __TM.set({ date: '1943-01-01', dormant: 'hide' }));
      if (await p.evaluate(() => __TM.view().length === 0))
        assert.match(await p.locator('#empty').innerText(), /No active teams/);
      else assert.equal(await p.locator('#empty').isVisible(), false);
      await p.evaluate(() => __TM.set({ dormant: 'show' }));
      assert.equal(await p.locator('#empty').isVisible(), false);
      await p.goto(process.env.SITE_URL + 'rankings.html#source=world');
      await p.waitForFunction(
        () =>
          window.__TM &&
          __TM.state().source === 'world' &&
          __TM.view().length > 0,
      );
      await p.evaluate(() => __TM.set({ find: 'zzzz-no-team' }));
      assert.match(
        await p.locator('#empty').innerText(),
        /No teams match your search/,
      );
      await p.evaluate(() => __TM.set({ find: '' }));
      assert.equal(await p.locator('#empty').isVisible(), false);
      await p.goto(
        process.env.SITE_URL + 'head-to-head.html#a=France&b=New%20Zealand',
      );
      await p.waitForFunction(() => window.__H2H);
      for (const range of [
        ['', ''],
        ['2020-01-01', '2022-12-31'],
        ['1800-01-01', '1800-12-31'],
      ]) {
        const expected = await p.evaluate(([from, to]) => {
          __H2H.set({ basis: 'restated', meetFrom: from, meetTo: to });
          const d = RUGBY_DATA;
          const f = Object.fromEntries(d.fields.map((n, i) => [n, i]));
          const teams = d.lookups.teams;
          const selected = d.rows
            .map((r, i) => [r, i])
            .filter(([r]) => {
              const h = teams[r[f.home]],
                a = teams[r[f.away]];
              return (
                ((h === 'France' && a === 'New Zealand') ||
                  (a === 'France' && h === 'New Zealand')) &&
                (!from || r[f.date] >= from) &&
                (!to || r[f.date] <= to)
              );
            });
          return {
            total: selected.length,
            eligible: selected.filter(
              ([r, i]) =>
                d.breakdowns[i] &&
                r[f.date] >= '1891-01-01',
            ).length,
          };
        }, range);
        assert.match(
          await p.locator('#basisnote').innerText(),
          new RegExp(
            `${expected.eligible} of ${expected.total} ${expected.total === 1 ? 'meeting' : 'meetings'} in this view`,
          ),
        );
      }
      await p.evaluate(() => __H2H.set({ basis: 'played' }));
      assert.equal(await p.locator('#basisnote').isVisible(), false);
      await p.close();
    }
    console.log(
      'PASS context messages: ranking search, inactivity, pre-match and official states; selected rivalry restatement coverage and date ranges at phone/desktop widths',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
