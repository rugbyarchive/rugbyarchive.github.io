const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  try {
    const p = await b.newPage();
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const failures = [];
    const origin = new URL(process.env.SITE_URL).origin;
    function record(req, reason) {
      const url = new URL(req.url());
      if (url.origin === origin) failures.push([url.pathname, reason]);
    }
    p.on('requestfailed', (req) => record(req, req.failure()?.errorText));
    p.on('response', (res) => {
      if (res.status() >= 400) record(res.request(), res.status());
    });
    for (const page of ['index', 'head-to-head', 'scoring', 'rankings']) {
      failures.length = 0;
      try {
        await p.goto(process.env.SITE_URL + page + '.html');
        if (page === 'rankings') await p.locator('.tmoptions summary').click();
        await p.locator('#export').waitFor();
        if (page === 'head-to-head')
          await p.evaluate(() =>
            window.__H2H.set({ a: 'France', b: 'New Zealand' }),
          );
        assert.equal(
          await p.evaluate(() =>
            [null, 0, false, 'a,b', 'say "hi"', 'a\rb', 'a\nb']
              .map(window.RUGBY_CSV.quote)
              .join('|'),
          ),
          '|0|false|"a,b"|"say ""hi"""|"a\rb"|"a\nb"',
        );
        const [d] = await Promise.all([
          p.waitForEvent('download'),
          p.locator('#export').click(),
        ]);
        assert(d.suggestedFilename().endsWith('.csv'));
        const data = fs.readFileSync(await d.path());
        assert.deepEqual([...data.subarray(0, 3)], [239, 187, 191]);
        assert(data.toString('utf8').split('\r\n').length > 2);
        if (page === 'index' || page === 'scoring' || page === 'head-to-head') {
          const text = data.toString('utf8');
          assert(text.includes('Match ID'));
          assert(!text.includes('Excel row'));
          const ids = await p.evaluate(() => {
            const d = window.RUGBY_DATA;
            return d.rows.map((r) => r[d.fields.indexOf('match_id')]);
          });
          assert(
            ids.some((id) => text.includes(id)),
            'Export must contain actual stable IDs',
          );
        }
        assert.deepEqual(errors, []);
      } catch (error) {
        const state = await p
          .evaluate(() => ({
            ready: document.readyState,
            rows: window.RUGBY_DATA?.rows?.length ?? null,
            visible: ['app', 'loading', 'dataerror', 'export'].filter(
              (id) => document.getElementById(id)?.getClientRects().length,
            ),
          }))
          .catch(() => null);
        console.error(
          'CSV export diagnostic',
          JSON.stringify({
            page,
            state,
            failures: failures.slice(-10),
            errors: errors.slice(-5),
          }),
        );
        throw error;
      }
    }
  } finally {
    await b.close();
  }
  console.log(
    'PASS CSV export: four tools download populated UTF-8 CSV; quotes, commas, line breaks, zero and false retained.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
