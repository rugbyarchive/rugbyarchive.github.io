const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = process.env.SITE_URL + 'scoring.html';
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1440]) {
      const p = await b.newPage({ viewport: { width, height: 844 } });
      await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
      await p.goto(url);
      await p.waitForFunction(() => window.__SC);
      const labels = [
        '1949–1970/71',
        '1971/72–1977',
        '1978–Jun 1992',
        'Jul 1992–2016',
      ];
      for (const selector of ['#f-target', '#eratable', '#covtable']) {
        const text = await p.locator(selector).textContent();
        for (const t of labels)
          assert(text.includes(t), selector + ' needs ' + t);
      }
      const checked = await p.evaluate(() => {
        const d = RUGBY_DATA,
          c = d.scoring,
          offset = (name) => d.fields.indexOf(name);
        const expected = new Map(c.rows.map((r) => [r[0], [0, 0]]));
        d.rows.forEach((r, i) => {
          const year =
            c.original_era_years[r[offset('match_id')]] ||
            +r[offset('date')].slice(0, 4);
          if (year < 1949) return;
          const group = c.rows.filter((v) => v[0] <= year).pop()[0];
          const totals = expected.get(group);
          if (d.breakdowns[i]) totals[0]++;
          totals[1]++;
        });
        const coverage = Array.from(
          document.querySelectorAll('#covtable tbody tr'),
        )
          .slice(-5)
          .map((tr) =>
            [1, 2].map((i) =>
              Number(tr.cells[i].textContent.replace(/,/g, '')),
            ),
          );
        return { coverage, expected: [...expected.values()].slice(-5) };
      });
      assert.deepEqual(checked.coverage, checked.expected);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.close();
    }
    // Browser-only arithmetic examples. No fixture or event is inserted into the archive.
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    await p.addInitScript(() => {
      Object.defineProperty(window, 'RUGBY_DATA', {
        configurable: true,
        set(d) {
          const field = (k) => d.fields.indexOf(k);
          const dates = [
            '1971-08-14',
            '1971-10-10',
            '1992-06-30',
            '1992-07-01',
          ];
          d.lookups.teams = ['Example A', 'Example B'];
          d.breakdowns = {};
          d.scoring.original_era_years = { example0: 1970, example2: 1991 };
          d.rows = dates.map((date, i) => {
            const row = d.fields.map(() => null);
            row[field('date')] = date;
            row[field('match_id')] = 'example' + i;
            row[field('home')] = 0;
            row[field('away')] = 1;
            row[field('home_score')] = [3, 4, 4, 5][i];
            row[field('away_score')] = 0;
            d.breakdowns[i] = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
            return row;
          });
          Object.defineProperty(window, 'RUGBY_DATA', {
            value: d,
            configurable: true,
            writable: true,
          });
        },
      });
    });
    await p.goto(url);
    await p.waitForFunction(() => window.__SC);
    const result = await p.evaluate(() => ({
      summary: __SC.summary(),
      rows: __SC.rows(4),
      era: [...document.querySelectorAll('#tablebody .trow')].map(
        (r) => r.children[8].innerText,
      ),
    }));
    assert.equal(result.summary.restatable, 4);
    assert.equal(result.summary.notReconciling, 0);
    assert.deepEqual(
      result.rows.map((r) => r[5]),
      [5, 5, 5, 5],
    );
    assert.deepEqual(
      result.era.sort(),
      [
        '1970/71 season',
        '1971/72–1977',
        'Jan–Jun 1992',
        'Jul 1992–2016',
      ].sort(),
    );
    console.log(
      'PASS season-aware coverage, table and target labels. Isolated one-try examples at both boundaries reconcile at 3, 4, 4 and 5.',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
