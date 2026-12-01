const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const base = process.env.SITE_URL || 'http://127.0.0.1:8870/';
  try {
    for (const width of [1440, 390]) {
      const p = await b.newPage({ viewport: { width, height: 900 } });
      await p.goto(base + 'index.html#yearFrom=1872&yearTo=1872');
      await p.waitForFunction(() => window.__ARCHIVE);
      assert((await p.locator('#tablebody .date-uncertain').count()) > 0);
      assert.equal(
        await p.locator('.date-uncertain').first().getAttribute('aria-label'),
        'Date uncertain',
      );
      const clipped = await p
        .locator('#tablebody .c-date')
        .evaluateAll((es) => es.some((e) => e.scrollWidth > e.clientWidth));
      assert.equal(clipped, false, 'Date and uncertainty marker must fit');
      if (process.env.EVIDENCE_DIR)
        await p.screenshot({
          path:
            process.env.EVIDENCE_DIR + '/date-uncertainty-' + width + '.png',
        });
      const all = await p.evaluate(() => __ARCHIVE.stats().played);
      assert(all > 0);
      await p.evaluate(() =>
        __ARCHIVE.setFilters({ dows: [0, 1, 2, 3, 4, 5, 6] }),
      );
      const expected = await p.evaluate(() => {
        const d = RUGBY_DATA,
          f = Object.fromEntries(d.fields.map((n, i) => [n, i]));
        return d.rows.filter(
          (r) => r[f.date].startsWith('1872-') && !r[f.date_guessed],
        ).length;
      });
      assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), expected);
      assert.equal(await p.locator('.date-uncertain').count(), 0);
      await p.goto(
        base +
          'head-to-head.html#a=England&b=Scotland&meetFrom=1872-01-01&meetTo=1872-12-31',
      );
      await p.locator('#meetbody .date-uncertain').first().waitFor();
      await p.goto(base + 'scoring.html');
      await p.locator('#tablebody .date-uncertain').first().waitFor();
      await p.goto(base + 'index.html#match=IRE-ARG-2021-11-21-001');
      await p.locator('.match-evidence a').first().waitFor();
      const links = await p
        .locator('.match-evidence a')
        .evaluateAll((es) =>
          es.map((e) => ({ text: e.textContent, url: e.href })),
        );
      assert(links.length > 0);
      for (const link of links)
        assert(
          link.text.includes(new URL(link.url).hostname.replace(/^www\./, '')),
        );
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.close();
    }
    console.log(
      'PASS date provenance: ambiguous dates visibly marked, excluded from weekday filters, and source destinations named at desktop/phone widths',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
