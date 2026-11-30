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
  const result = await p.evaluate(() => {
    __SC.set({ show: 'bad' });
    const bad = __SC.rows(20000);
    const d = RUGBY_DATA,
      f = Object.fromEntries(d.fields.map((x, i) => [x, i]));
    return {
      bad,
      keys: d.scoring.original_era_years,
      july: d.rows
        .filter((r) => r[f.date] >= '1992-07-01' && r[f.date] < '1992-09-01')
        .map((r) => r[f.match_id]),
    };
  });
  for (const date of ['06-26', '07-10', '07-31', '08-14']) {
    const id = 'NZL-BISL-1971-' + date + '-001';
    assert.equal(result.keys[id], 1970);
    assert(
      !result.bad.some(
        (r) => r[0] === '1971-' + date && r[1] === 'New Zealand',
      ),
    );
    await p.goto(process.env.SITE_URL + 'index.html#match=' + id);
    await p.waitForFunction(
      () =>
        document.querySelector('.drawer .dnote')?.textContent ||
        document.querySelector('.drawer'),
    );
    const rowIndex = await p.evaluate(
      (mid) =>
        RUGBY_DATA.rows.findIndex(
          (r) => r[RUGBY_DATA.fields.indexOf('match_id')] === mid,
        ),
      id,
    );
    const section = p
      .locator('#det-' + rowIndex + ' section')
      .filter({ has: p.locator('h4', { hasText: 'Scoring breakdown' }) });
    await section.waitFor();
    assert.match(
      await section.innerText(),
      /1970 scoring values applicable to this match/,
    );
    assert.equal(await section.locator('.bad').count(), 0);
    assert.equal(await section.locator('.ok').count(), 2);
  }
  assert(result.july.length > 0);
  for (const id of result.july)
    assert.equal(
      result.keys[id],
      undefined,
      'July 1992 must retain five-point tries',
    );
  assert(Object.keys(result.keys).some((id) => id.includes('-1992-')));
  await b.close();
  console.log(
    'PASS scoring transitions: four 1971 Lions Tests reconcile in scoring and details; Jan-June 1992 uses four-point tries; July-August stays unchanged.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
