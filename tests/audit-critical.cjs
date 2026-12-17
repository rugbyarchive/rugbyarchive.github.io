const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  const base = process.env.SITE_URL || 'http://127.0.0.1:8870/';
  for (const width of [1366, 1440]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    await p.goto(base + 'index.html');
    await p.waitForFunction(() => window.__ARCHIVE);
      await p.locator('#expand-filter-groups').click();
    const all = await p.evaluate(() => __ARCHIVE.stats().played);
    for (const day of ['6', '0', '2']) {
      await p.locator('#f-dow [data-v="' + day + '"]').click();
      assert((await p.evaluate(() => __ARCHIVE.stats().played)) < all);
      await p.locator('#reset').click();
      await p.waitForTimeout(100);
      assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), all);
      assert.deepEqual(await p.evaluate(() => __ARCHIVE.state().dows), []);
      assert(!p.url().includes('dows='));
    }
    await p.evaluate(() => (location.hash = 'team=France'));
    await p.waitForTimeout(150);
    const france = await p.evaluate(() => __ARCHIVE.stats().played);
    await p.reload();
    await p.waitForFunction(() => window.__ARCHIVE);
    assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), france);
    await p.goto(base + 'index.html#match=IRE-ARG-2021-11-21-001');
    await p.waitForFunction(() => document.querySelector('.match-evidence a'));
    const drawer = p.locator('.drawer').first();
    const targets = drawer.locator('a,button,input,select,textarea,[tabindex]');
    const count = await targets.count();
    assert(count >= 3);
    const rowId = (await drawer.getAttribute('id')).slice(4);
    await p.locator('#tablebody [data-exp="' + rowId + '"]').focus();
    await p.keyboard.press('Tab');
    await p.waitForTimeout(100);
    for (let i = 0; i < count; i++) {
      assert.equal(
        await p.evaluate(
          ({ rowId, i }) =>
            document
              .querySelector('#det-' + rowId)
              .querySelectorAll('a,button,input,select,textarea,[tabindex]')[
              i
            ] === document.activeElement,
          { rowId, i },
        ),
        true,
        'Tab target ' + i + ' at ' + width,
      );
      await p.locator('#tablewrap').evaluate((e) => {
        e.scrollTop += 12;
        e.dispatchEvent(new Event('scroll'));
      });
      await p.waitForTimeout(50);
      assert.equal(
        await p.evaluate(
          ({ rowId, i }) =>
            document
              .querySelector('#det-' + rowId)
              .querySelectorAll('a,button,input,select,textarea,[tabindex]')[
              i
            ] === document.activeElement,
          { rowId, i },
        ),
        true,
        'Scroll retained target ' + i,
      );
      if (i + 1 < count) {
        await p.keyboard.press('Tab');
        await p.waitForTimeout(100);
      }
    }
    for (const theme of ['terminal', 'light']) {
      await p.evaluate((t) => RUGBY_THEME.apply(t), theme);
      const ratios = await drawer
        .locator('.match-evidence a')
        .evaluateAll((es) => {
          const rgb = (s) => s.match(/[\d.]+/g).map(Number);
          const lum = (c) =>
            c
              .slice(0, 3)
              .map((v) => {
                v /= 255;
                return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
              })
              .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
          return es.map((e) => {
            let bg;
            for (let n = e; n; n = n.parentElement) {
              let c = rgb(getComputedStyle(n).backgroundColor);
              if (c.length === 3 || c[3] === 1) {
                bg = c;
                break;
              }
            }
            const x = lum(rgb(getComputedStyle(e).color)),
              y = lum(bg);
            return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
          });
        });
      assert(ratios.length);
      assert(
        ratios.every((r) => r >= 4.5),
        theme + JSON.stringify(ratios),
      );
    }
    await p.close();
  }
  const p = await b.newPage();
  await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
  await p.goto(base + 'rankings.html#source=world');
  await p.waitForFunction(() => window.__TM && __TM.state().source === 'world');
  // The range maximum is the actual last saved official snapshot, independent of calendar date.
  assert.equal(
    await p.locator('#slider').inputValue(),
    await p.locator('#slider').getAttribute('max'),
  );
  await p.goto(base + 'rankings.html#source=world&date=2026-10-12');
  await p.waitForFunction(() => window.__TM && __TM.state().source === 'world');
  assert.equal(await p.locator('#datebox').inputValue(), '2026-10-12');
  await p.goto(base + 'rankings.html');
  await p.waitForFunction(() => window.__TM);
  await p.locator('#f-source [data-v="world"]').click();
  await p.waitForFunction(() => __TM.state().source === 'world');
  assert.equal(
    await p.locator('#slider').inputValue(),
    await p.locator('#slider').getAttribute('max'),
  );
  await b.close();
  console.log(
    'PASS audit critical: weekday reset, detail keyboard focus, citation contrast and latest official default; historical date retained.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
