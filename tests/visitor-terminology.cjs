const { chromium } = require('playwright');
const { fork } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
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
    await p.goto(url + 'head-to-head.html#team=France&opponent=New%20Zealand');
    await p.waitForFunction(() => window.__H2H);
    await p.evaluate(() => __H2H.set({ a: 'France', b: 'New Zealand' }));
    let dl = p.waitForEvent('download');
    await p.locator('#export').click();
    let text = fs.readFileSync(await (await dl).path(), 'utf8');
    assert(text.includes('Match ID'));
    assert(!text.includes('Excel row'));
    const ids = await p.evaluate(() => {
      const d = RUGBY_DATA,
        f = Object.fromEntries(d.fields.map((x, i) => [x, i]));
      return d.rows
        .filter(
          (r) =>
            [r[f.home], r[f.away]]
              .map((i) => d.lookups.teams[i])
              .sort()
              .join('|') === 'France|New Zealand',
        )
        .map((r) => r[f.match_id]);
    });
    assert(ids.length > 50);
    for (const id of ids) assert(text.includes(id), id);
    await p.goto(url + 'scoring.html');
    await p.waitForFunction(() => window.__SC);
    assert.doesNotMatch(
      await p.locator('#src').innerText(),
      /SECTION|built-in|workbook/i,
    );
    const reviewNote = await p.locator('#scoring-review-note').innerText();
    assert.match(reviewNote, /two scoring references disagree/i);
    assert.match(reviewNote, /historical boundaries and goal-from-mark values/i);
    assert.match(reviewNote, /differences are reviewed/i);
    assert.match(reviewNote, /Recorded results are unchanged/i);
    dl = p.waitForEvent('download');
    await p.locator('#export').click();
    text = fs.readFileSync(await (await dl).path(), 'utf8');
    assert(!/SECTION 4|built-in|workbook/i.test(text));
    assert(text.includes('under review'));
    await p.goto(url + 'index.html');
    await p.waitForFunction(() => window.__ARCHIVE);
    assert.doesNotMatch(
      await p.locator('body').innerText(),
      /workbook|Spreadsheet row/,
    );
    console.log(
      'PASS visitor terminology: H2H export contains every expected stable Match ID, reference UI/export explain historical review without build diagnostics, filters use plain-language status notes',
    );
  } finally {
    if (b) await b.close();
    if (server) server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
