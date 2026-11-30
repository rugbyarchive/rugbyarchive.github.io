const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  const p = await b.newPage();
  await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
  await p.goto(process.env.SITE_URL + 'scoring.html');
  await p.waitForFunction(() => window.__SC);
  const expected = await p.evaluate(() => {
    const d = RUGBY_DATA,
      f = Object.fromEntries(d.fields.map((x, i) => [x, i]));
    return Object.keys(d.breakdowns).filter(
      (i) => +d.rows[i][f.date].slice(0, 4) > d.scoring.goals_era_ends,
    ).length;
  });
  assert.equal(await p.evaluate(() => __SC.summary().restatable), expected);
  assert(
    (await p.evaluate(() => __SC.rows(20000))).every(
      (r) => r[0] >= '1885-01-01',
    ),
  );
  await p.selectOption('#f-team', 'Samoa');
  const samoa = await p.evaluate(() => __SC.rows(20000));
  assert(samoa.length > 0 && samoa.length < expected);
  assert(
    samoa.every(
      (r) =>
        ['Samoa', 'Western Samoa'].includes(r[1]) ||
        ['Samoa', 'Western Samoa'].includes(r[4]),
    ),
  );
  const number = await p.locator('#sccards .big').first().innerText();
  assert.equal(+number.replaceAll(',', ''), samoa.length);
  await p.goto(process.env.SITE_URL + 'head-to-head.html#a=Scotland&b=England');
  await p.waitForFunction(() => window.__H2H);
  const played = await p.evaluate(() => {
    __H2H.set({
      meetFrom: '1871-01-01',
      meetTo: '1884-12-31',
      basis: 'played',
    });
    return __H2H.stats();
  });
  const restated = await p.evaluate(() => {
    __H2H.set({ basis: 'restated' });
    return __H2H.stats();
  });
  assert(played.played > 0);
  assert.equal(restated.restated, 0);
  assert.deepEqual(restated, played);
  await b.close();
  console.log(
    'PASS scoring scope: goals-era records excluded from points restatement, summary cards reflect team filters, early H2H scores preserved.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
