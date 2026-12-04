const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [320, 390, 1440])
      for (const theme of ['terminal', 'light']) {
        const p = await b.newPage({ viewport: { width, height: 900 } });
        await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
        await p.goto(process.env.SITE_URL + 'index.html#team=France');
        await p.waitForFunction(
          () => window.__ARCHIVE && window.RUGBY_RANKING_RECORDS,
        );
        await p
          .locator('#themeswitch [data-theme="' + theme + '"]')
          .dispatchEvent('click');
        if (width <= 700) {
          await p.locator('#statstoggle').click();
          await p
            .locator('summary')
            .filter({ hasText: 'Records, streaks and rankings' })
            .click();
        }
        const box = p.locator('#ranking-records');
        assert(await box.isVisible());
        const note = await box.locator('.note').first().innerText();
        assert(
          note.includes(
            'first saved occurrence, not necessarily the first time',
          ),
        );
        assert(note.includes('Missing or unsaved updates'));
        assert(note.includes('Reconstructed: first end-of-day occurrence'));
        assert(!note.includes('First date reached.'));
        const links = await box
          .locator('tbody a')
          .evaluateAll((a) =>
            a.map((e) => ({
              href: e.getAttribute('href'),
              rank: e.querySelector('strong').textContent,
            })),
          );
        const expected = await p.evaluate(() =>
          ['world', 'archive'].flatMap((source) =>
            ['highest', 'lowest'].map((key) => {
              const r = RUGBY_RANKING_RECORDS.teams.France[source][key];
              return {
                href:
                  'rankings.html#source=' +
                  source +
                  '&date=' +
                  r[1] +
                  '&team=France',
                rank: 'No. ' + r[0],
              };
            }),
          ),
        );
        assert.deepEqual(links, expected);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
        await box.locator('tbody a').first().click();
        await p.waitForFunction(
          () => window.__TM && __TM.state().source === 'world',
        );
        assert(p.url().includes('source=world'));
        await p.close();
      }
    console.log(
      'PASS ranking record limits: visible first-saved-date caveat adjacent to unchanged extrema and links; both themes at320/390/1440; official link opens correct source',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
