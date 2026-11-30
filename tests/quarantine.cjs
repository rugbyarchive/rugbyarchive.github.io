const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  const p = await b.newPage();
  await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
  const pairs = [
    ['GEO-USA-2009-06-22-001', 'USA-GEO-2009-06-21-001'],
    ['ISR-BIH-2008-09-06-001', 'ISR-CYP-2008-09-06-001'],
  ];
  for (const [old, canonical] of pairs) {
    await p.goto(process.env.SITE_URL + 'index.html#match=' + old);
    await p.waitForFunction(
      () => window.__ARCHIVE && __ARCHIVE.linkedRow() >= 0,
    );
    const result = await p.evaluate(() => {
      const d = RUGBY_DATA,
        f = Object.fromEntries(d.fields.map((x, i) => [x, i]));
      return {
        id: d.rows[__ARCHIVE.linkedRow()][f.match_id],
        ids: d.rows.map((r) => r[f.match_id]),
        count: d.meta.matches,
      };
    });
    assert.equal(result.id, canonical);
    assert(!result.ids.includes(old));
    assert.equal(result.ids.filter((x) => x === canonical).length, 1);
    assert.equal(result.count, result.ids.length);
    const notes = await p.locator('.drawer .match-evidence').last().innerText();
    assert.match(notes, /Archive correction/);
    assert.match(notes, /Official record supporting/);
    await p.goto(process.env.SITE_URL + 'report.html?match=' + old);
    await p.locator('#report-form').waitFor({ state: 'visible' });
    assert.equal(await p.locator('#report-id').inputValue(), canonical);
  }
  await p.goto(process.env.SITE_URL + 'rankings.html');
  await p.waitForFunction(() => window.__TM);
  const retained = await p.evaluate(() => {
    const d = RUGBY_RANKINGS;
    return d.matches.map((r) => [
      new Date(Date.parse(d.epoch) + r[0] * 86400000)
        .toISOString()
        .slice(0, 10),
      d.teams[r[1]],
      d.teams[r[2]],
      r[3],
      r[4],
    ]);
  });
  assert(
    !retained.some(
      (r) => r[0] === '2009-06-22' && r[1] === 'Georgia' && r[2] === 'USA',
    ),
  );
  assert(
    !retained.some(
      (r) =>
        r[0] === '2008-09-06' &&
        r[1] === 'Israel' &&
        r[2] === 'Bosnia and Herzegovina',
    ),
  );
  assert.equal(
    retained.filter(
      (r) => r[0] === '2009-06-21' && r[1] === 'USA' && r[2] === 'Georgia',
    ).length,
    1,
  );
  await b.close();
  console.log(
    'PASS quarantine: duplicate/misattributed rows absent from archive and reconstruction; canonical records and old archive/report links retained with official-source explanations.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
