const { chromium } = require('playwright');
const assert = require('node:assert/strict');
// Exercise both cached and rebuilt navigation. The restore key belongs to a single history entry.
(async () => {
  const base = process.env.SITE_URL;
  assert(base);
  const rows = [];
  for (const cache of [true, false]) {
    const browser = await chromium.launch({ channel: 'msedge', headless: true,
      ignoreDefaultArgs: cache ? ['--disable-back-forward-cache'] : [] });
    try {
      for (const width of [390, 1440, 320]) {
        const phone = width < 700;
        const ctx = await browser.newContext({ viewport: { width, height: 850 }, isMobile: phone, hasTouch: phone });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.setDefaultTimeout(20000);
        await page.route(/cloudflareinsights|formspree/, route => route.abort());
        await page.addInitScript(theme => {
          localStorage.setItem('rugby-theme', theme);
          addEventListener('pagehide', () => { window.cachedReturn = undefined; });
          addEventListener('pageshow', e => {
            window.cachedReturn = e.persisted;
            if (sessionStorage.getItem('focus-check') && document.getElementById('f-target')) {
              sessionStorage.removeItem('focus-check');
              const target = Array.from(document.querySelectorAll('.mobile-menu summary, .mainnav a[href="about.html"]'))
                .find(link => link.getClientRects().length);
              target.focus();
              window.chosenControl = target;
            }
          });
        }, width === 390 ? 'light' : 'terminal');
        const ready = async () => {
          // Match the application's pageshow lifecycle on fresh and cached navigation.
          await page.waitForFunction(() => typeof window.cachedReturn === 'boolean' && window.__SC && !document.getElementById('app').hidden);
          await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
        };
        const snap = () => page.evaluate(() => ({
          href: location.href, team: document.getElementById('f-team').value,
          era: document.getElementById('f-target').value, summary: window.__SC.summary(),
          visibleCount: document.getElementById('rowcount').textContent,
          show: document.querySelector('#f-show .on')?.dataset.v, firstRows: window.__SC.rows(3)
        }));
        const focus = () => page.evaluate(() => {
          const a = document.activeElement, rect = a.getBoundingClientRect();
          return {
            restored: a === window.chosenControl ? 'moved' : a.getAttribute('href') || a.tagName,
            inView: rect.width > 0 && rect.top >= -1 && rect.bottom <= innerHeight + 1,
            indicator: a.matches(':focus-visible') && getComputedStyle(a).outlineStyle !== 'none',
            cached: !!window.cachedReturn, pending: !!history.state?.toolReturn,
            overflow: document.documentElement.scrollWidth - innerWidth
          };
        });
        const url = base + 'scoring.html#target=1992&team=France';
        await page.goto(url);
        await ready();
        const expected = await snap();
        assert.equal(expected.team, 'France');
        assert.equal(expected.era, '1992');
        assert.equal(Number(expected.visibleCount.replaceAll(',', '')), expected.summary.shown);
        assert(expected.summary.shown > 0);
        assert.equal((await focus()).restored, 'BODY');
        for (const mode of (cache ? ['keyboard', 'rankings'] : ['keyboard', 'rankings', 'pointer', 'moved'])) {
          const keyboard = mode === 'keyboard' || mode === 'rankings';
          const dest = mode === 'keyboard' ? 'about.html' : 'rankings.html';
          if (phone) await page.locator('.mobile-menu summary:visible').first().press('Enter');
          const nav = page.locator((phone ? '.mobile-nav' : '.mainnav') + ' a[href="' + dest + '"]');
          if (mode === 'moved') await page.evaluate(() => sessionStorage.setItem('focus-check','1'));
          if (mode === 'pointer') await nav.click();
          else await nav.press('Enter');
          await page.waitForURL('**/' + dest + '*');
          await page.goBack({waitUntil:'commit'});
          await ready();
          const result = await focus();
          rows.push({ width, cacheEnabled: cache, mode, ...result });
          assert.deepEqual(await snap(), expected);
          assert.equal(result.restored, keyboard ? dest : mode === 'pointer' ? 'BODY' : 'moved');
          if (keyboard) assert(result.inView && result.indicator, JSON.stringify(result));
          assert(!result.pending && result.overflow <= 1);
          await page.reload();
          await ready();
          assert.equal((await focus()).restored, 'BODY');
          assert.deepEqual(await snap(), expected);
        }
        assert.deepEqual(errors, []);
        await ctx.close();
      }
    } finally {
      await browser.close();
    }
  }
  assert.equal(rows.length, 18);
  console.log(JSON.stringify(rows));
  console.log('PASS 18 scoring return cases with', rows.filter(r => r.cached).length, 'observed cached returns');
})().catch(e => { console.error(e); process.exitCode = 1; });
