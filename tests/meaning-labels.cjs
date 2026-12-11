const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  try {
    for (const width of [1440, 390])
      for (const theme of ['terminal', 'light']) {
        const page = await browser.newPage({
          viewport: { width, height: 900 },
        });
        await page.route(/cloudflareinsights|formspree/, (r) => r.abort());
        await page.goto(process.env.SITE_URL + 'head-to-head.html');
        await page.waitForFunction(() => window.__H2H);
        await page.evaluate((theme) => {
          document.documentElement.dataset.theme = theme;
          __H2H.set({
            a: 'France',
            b: 'New Zealand',
            mode: 'compare',
            aFrom: '2010-01-01',
            aTo: '2015-12-31',
            bFrom: '2010-01-01',
            bTo: '2015-12-31',
          });
        }, theme);
        const labelled = page.locator(
          '#era-comparison td.era-better, #era-comparison td.era-worse',
        );
        assert((await labelled.count()) > 10);
        for (const cell of await labelled.all()) {
          const label = cell.locator('.era-comparison-label');
          assert(await label.isVisible());
          const text = await label.innerText();
          assert(['Better figure', 'Weaker figure'].includes(text));
          assert(
            (await cell.getAttribute('aria-label')).startsWith(text + ':'),
          );
        }
        assert.equal(
          await page
            .locator(
              '#era-comparison td:not(.era-better):not(.era-worse) .era-comparison-label',
            )
            .count(),
          0,
        );
        await page.addStyleTag({
          content: '.era-better,.era-worse{color:inherit!important}',
        });
        assert(
          await labelled.first().locator('.era-comparison-label').isVisible(),
          'Meaning survives removing colour',
        );
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          'No page overflow',
        );
        if (
          process.env.AUDIT_SCREENSHOT &&
          width === 390 &&
          theme === 'light'
        ) {
          await page
            .locator('#era-comparison')
            .screenshot({ path: process.env.AUDIT_SCREENSHOT });
        }
        await page.goto(process.env.SITE_URL + 'scoring.html');
        await page.locator('#app:not([hidden])').waitFor();
        const legend = page.locator('#scoring-symbols');
        assert(await legend.isVisible());
        const note = await legend.innerText();
        assert(note.includes('⇄ means the winner changes'));
        assert(note.includes('✕ means the original-era calculation differs'));
        assert(note.includes('does not prove the recorded result is wrong'));
        await page.evaluate(() => __SC.set({ show: 'flip' }));
        assert(
          (await page
            .getByRole('img', {
              name: 'Winner changes under selected scoring rules',
            })
            .count()) > 0,
        );
        // A healthy archive may have no discrepancies. Exercise the warning
        // with a temporary browser-only mutation, then restore the record.
        const original = await page.evaluate(() => {
          __SC.set({ show: 'bad' });
          const before = __SC.summary().notReconciling;
          const f = Object.fromEntries(RUGBY_DATA.fields.map((x, i) => [x, i]));
          const row = RUGBY_DATA.rows.find(r => r[f.match_id] === 'ARG-NZL-2021-09-11-001');
          const score = row[f.home_score];
          row[f.home_score] = score + 1;
          __SC.set({ show: 'bad' });
          return { before, score, after: __SC.summary().notReconciling };
        });
        assert.equal(original.after, original.before + 1);
        assert(
          (await page
            .getByRole('img', {
              name: 'Scoring calculation needs review',
              includeHidden: true,
            })
            .count()) > 0,
        );
        const restored = await page.evaluate(({ score }) => {
          const f = Object.fromEntries(RUGBY_DATA.fields.map((x, i) => [x, i]));
          const row = RUGBY_DATA.rows.find(r => r[f.match_id] === 'ARG-NZL-2021-09-11-001');
          row[f.home_score] = score;
          __SC.set({ show: 'bad' });
          return __SC.summary().notReconciling;
        }, original);
        assert.equal(restored, original.before);
        await page.close();
      }
  } finally {
    await browser.close();
  }
  console.log(
    'PASS meaning labels: visible better/weaker labels agree with accessible names, neutral cells stay neutral, meaning survives colour removal; scoring symbols explained without hover; desktop/phone and both themes.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
