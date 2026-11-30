const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  const p = await b.newPage();
  await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 900 });
    await p.goto(process.env.SITE_URL + 'index.html#opp=Japan');
    await p.waitForFunction(() => window.__ARCHIVE);
    const expected = await p.evaluate(() => {
      const d = RUGBY_DATA,
        f = Object.fromEntries(d.fields.map((x, i) => [x, i])),
        t = d.lookups.teams.indexOf('Japan');
      let won = 0,
        drawn = 0,
        lost = 0,
        pf = 0,
        pa = 0,
        played = 0;
      for (const r of d.rows) {
        if (r[f.home] !== t && r[f.away] !== t) continue;
        played++;
        const a = r[r[f.home] === t ? f.home_score : f.away_score],
          b = r[r[f.home] === t ? f.away_score : f.home_score];
        pf += a;
        pa += b;
        won += a > b;
        drawn += a === b;
        lost += a < b;
      }
      return { won, drawn, lost, pf, pa, played };
    });
    const actual = await p.evaluate(() => __ARCHIVE.stats());
    for (const k of Object.keys(expected))
      assert.equal(actual[k], expected[k], k);
    assert((await p.locator('#wdl-label').textContent()).includes("Japan's"));
    await p.evaluate(() => __ARCHIVE.setFilters({ result: 'W' }));
    assert.equal(
      await p.evaluate(() => __ARCHIVE.stats().played),
      expected.won,
    );
    assert.equal(await p.evaluate(() => __ARCHIVE.stats().lost), 0);
    const opponent = await p.evaluate(() => {
      __ARCHIVE.setFilters({ result: 'any', oppRankMin: 1, oppRankMax: 10 });
      return __ARCHIVE.stats();
    });
    const team = await p.evaluate(() => {
      __ARCHIVE.setFilters({ team: 'Japan', opp: '' });
      return __ARCHIVE.stats();
    });
    assert.deepEqual(
      opponent,
      team,
      'Identical side and rank filters must yield identical records, streaks and form',
    );
    await p.evaluate(() =>
      __ARCHIVE.setFilters({
        team: '',
        opp: 'Japan',
        oppRankMin: null,
        oppRankMax: null,
      }),
    );
    const download = p.waitForEvent('download');
    await p.evaluate(() => document.getElementById('export').click());
    const csv = fs.readFileSync(await (await download).path(), 'utf8');
    assert(csv.includes('Result (Japan)'));
    await p.evaluate(() =>
      __ARCHIVE.setFilters({ team: 'France', opp: 'Japan' }),
    );
    const pairs = await p.evaluate(() => ({
      stats: __ARCHIVE.stats(),
      rows: __ARCHIVE.rowsOut(20000),
    }));
    assert(pairs.rows.length > 0);
    assert.equal(pairs.stats.played, pairs.rows.length);
    assert((await p.locator('#wdl-label').textContent()).includes("France's"));
    await p.evaluate(() => __ARCHIVE.reset());
    assert.equal(await p.locator('.analysis .cards').isVisible(), false);
  }
  await b.close();
  console.log(
    'PASS opponent perspective: independent Japan totals, points, W filters, rank bands, streaks, CSV label, paired-team priority and reset at desktop/phone widths.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
