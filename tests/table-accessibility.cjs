const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  const base = process.env.SITE_URL;
  for (const width of [390, 1440]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    for (const [file, hash] of [
      ['index', 'match=IRE-ARG-2021-11-21-001'],
      ['rankings', ''],
      ['scoring', ''],
      ['head-to-head', 'a=France&b=New%20Zealand'],
      ['head-to-head', 'a=France'],
    ]) {
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(base + file + '.html#' + hash);
      await p.waitForTimeout(250);
      const cards = width === 390 && file === 'head-to-head';
      if (cards) {
        assert(await p.locator('.mobile-meeting,.mobile-opponent').count());
        continue;
      }
      const tables = p.locator(
        '[data-rugby-table][role=table]:visible,.matchtable[role=table]:visible',
      );
      assert(await tables.count());
      const problems = await tables.evaluateAll((ts) =>
        ts
          .filter(
            (t) =>
              t.getBoundingClientRect().width &&
              t.getBoundingClientRect().height,
          )
          .flatMap((t) => {
            const problems = [],
              heads = t.querySelectorAll('[role=columnheader]'),
              rows = t.querySelectorAll('[role=row]');
            if (!heads.length) problems.push('no column headers');
            if (+t.getAttribute('aria-rowcount') < rows.length)
              problems.push('rowcount too low');
            for (const r of rows) {
              if (!r.hasAttribute('aria-rowindex'))
                problems.push('missing rowindex');
              if (!r.querySelector('[role=cell],[role=columnheader]'))
                problems.push('row has no cells');
            }
            for (const c of t.querySelectorAll('[role=cell]'))
              if (c.parentElement.getAttribute('role') !== 'row')
                problems.push('orphan cell');
            for (const d of t.querySelectorAll('.drawer'))
              if (d.parentElement.getAttribute('role') !== 'cell')
                problems.push('drawer outside cell');
            return problems;
          }),
      );
      assert.deepEqual(problems, [], file + width);
      if (width === 1440 && ['rankings', 'scoring'].includes(file)) {
        const height = await p
          .locator('#tablewrap')
          .evaluate((e) => e.clientHeight);
        assert(
          height > 150 && height < 1000,
          file + ' virtual viewport height: ' + height,
        );
      }
      const snapshot = await tables.first().ariaSnapshot();
      assert(/columnheader/.test(snapshot), snapshot.slice(0, 400));
      assert.deepEqual(errors, []);
    }
    await p.close();
  }
  await b.close();
  console.log(
    'PASS table accessibility: named tables, headers, row counts/indices, valid detail cells and preserved phone cards.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
