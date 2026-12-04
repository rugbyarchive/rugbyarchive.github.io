const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  for (const width of [390, 1440]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    await p.goto(
      process.env.SITE_URL + 'index.html#dateFrom=2021-11-01&dateTo=2021-11-30',
    );
    await p.waitForFunction(() => window.__ARCHIVE);
    const chips = await p.locator('#chipset').innerText();
    assert(
      chips.includes('Nov 2021') && !chips.includes('2021-11-'),
      'Readable filter dates',
    );
    assert(
      new URLSearchParams(new URL(p.url()).hash.slice(1)).get('dateFrom') ===
        '2021-11-01',
    );
    await p.goto(process.env.SITE_URL + 'head-to-head.html');
    await p.waitForFunction(() => window.__H2H);
    await p.evaluate(() =>
      __H2H.set({
        a: 'France',
        b: 'New Zealand',
        mode: 'compare',
        aFrom: '2010-01-01',
        aTo: '2015-12-31',
        bFrom: '2010-01-01',
        bTo: '2015-12-31',
      }),
    );
    assert.equal(await p.locator('#aFrom').inputValue(), '2010-01-01');
    const region = p.locator('#era-comparison');
    const txt = await region.innerText();
    assert(txt.includes('1 Jan 2010 to 31 Dec 2015'));
    assert(
      !/\b\d{4}-\d{2}-\d{2}\b/.test(txt),
      'Comparison headings, streaks and record dates readable',
    );
    const records = await region.locator('a[href*="match="]').count();
    assert(records >= 2);
    for (const a of await region.locator('a[href*="dateFrom="]').all())
      assert((await a.getAttribute('href')).includes('dateFrom=2010-01-01'));
    const download = p.waitForEvent('download');
    await p.locator('#export').click();
    const fs = require('node:fs');
    const csv = fs.readFileSync(await (await download).path(), 'utf8');
    assert(
      csv.includes('2010-01-01 to 2015-12-31'),
      'Existing comparison CSV keeps ISO dates',
    );
    for (const source of ['archive', 'world']) {
      await p.goto(
        process.env.SITE_URL +
          'rankings.html?datecheck=' +
          source +
          '#source=' +
          source +
          '&date=2023-10-28',
      );
      await p.waitForFunction(() => window.__TM);
      if (await p.locator('#time-travel-toggle').isVisible())
        await p.locator('#time-travel-toggle').click();
      await p
        .locator('summary')
        .filter({ hasText: 'Jump to a milestone' })
        .click();
      await p.locator('#milestone-note').waitFor({ state: 'visible' });
      const note = await p.locator('#milestone-note').innerText();
      assert(note.includes('28 Oct 2023'));
      assert(!/\b\d{4}-\d{2}-\d{2}\b/.test(note));
      if (source === 'world')
        assert(note.includes('Official snapshot: 28 Oct 2023'));
      assert(
        (
          await p
            .locator('#jumps button[data-d="2023-10-28"]')
            .getAttribute('title')
        ).includes('28 Oct 2023'),
      );
      assert.equal(await p.locator('#datebox').inputValue(), '2023-10-28');
      assert(
        new URLSearchParams(new URL(p.url()).hash.slice(1)).get('date') ===
          '2023-10-28',
      );
    }
    await p.close();
  }
  await b.close();
  console.log(
    'PASS summary dates: readable archive chips and comparison headings, records and streaks at phone/desktop widths; ranking milestone notes/tooltips readable; date inputs, shared links and CSV retain ISO.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
