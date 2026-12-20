const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
  });
  const errors = [];
  try {
    for (const width of [390, 1280]) {
      const p = await browser.newPage({
        viewport: { width, height: 860 },
        reducedMotion: 'no-preference',
      });
      p.on('pageerror', (e) => errors.push(e.message));
      await p.route(/formspree|cloudflareinsights/, (r) => r.abort());
      const base =
        process.env.SITE_URL +
        'rankings.html#source=archive&unit=calendar-day&find=Uganda&date=2025-07-';
      await p.goto(base + '19');
      await p.waitForFunction(
        () =>
          window.__TM && document.querySelectorAll('#rulenote a').length === 4,
      );
      const play = p.locator('#play'),
        links = p.locator('#rulenote a');
      if (!(await play.isVisible()))
        await p.locator('#time-travel-toggle').click();
      await p.locator('#rulenote').evaluate((e) => {
        const d = e.closest('details');
        if (d) d.open = true;
      });
      const hasFocus = async (el) =>
        assert(await el.evaluate((e) => document.activeElement === e));
      await links.first().focus();
      await p.keyboard.press('Tab');
      const link = await links.nth(1).elementHandle();
      for (const motion of ['reduce', 'no-preference']) {
        await p.emulateMedia({ reducedMotion: motion });
        await p.waitForFunction(
          (disabled) => document.querySelector('#play').disabled === disabled,
          motion === 'reduce',
        );
        await hasFocus(link);
      }
      await links.last().focus();
      await p.evaluate((url) => {
        location.hash = new URL(url).hash;
      }, base + '20');
      await p.waitForFunction(
        () => document.querySelector('#datebox').value === '2025-07-20',
      );
      await hasFocus(links.last());
      await p.goBack();
      await p.waitForFunction(
        () => document.querySelector('#datebox').value === '2025-07-19',
      );
      await hasFocus(links.last());
      await p.goForward();
      await p.waitForFunction(
        () => document.querySelector('#datebox').value === '2025-07-20',
      );
      await hasFocus(links.last());
      await p.evaluate((url) => {
        location.hash = new URL(url).hash;
      }, base + '23');
      await p.waitForFunction(() => !document.querySelector('#rulenote a'));
      await hasFocus(p.locator('#rulenote'));
      assert.equal(await p.locator('#rulenote').getAttribute('tabindex'), '-1');
      await p.keyboard.press('Tab');
      assert(await p.evaluate(() => document.activeElement !== document.body));
      await play.focus();
      await p.keyboard.press('Enter');
      assert.equal(await play.getAttribute('aria-pressed'), 'true');
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await p.waitForFunction(() => document.querySelector('#play').disabled);
      await hasFocus(p.locator('#step-unit'));
      assert.equal(await play.getAttribute('aria-pressed'), 'false');
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      await p.waitForFunction(() => !document.querySelector('#play').disabled);
      await hasFocus(p.locator('#step-unit'));
      await p.close();
    }
    assert.deepEqual(errors, []);
    console.log('PASS motion, history, note fallback and Play at 390 and 1280');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
