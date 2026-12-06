const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [320, 390, 1440]) for (const theme of ['terminal', 'light']) {
      const p = await b.newPage({ viewport: { width, height: 900 } });
      await p.route(/cloudflareinsights|formspree/, r => r.abort());
      await p.goto(process.env.SITE_URL + 'index.html');
      await p.waitForFunction(() => window.__ARCHIVE);
      await p.locator('#themeswitch [data-theme="' + theme + '"]').dispatchEvent('click');
      if (width < 701) await p.locator('#filtertoggle').click();
      const before = p.url();
      for (const id of ['full-definition', 'sides-definition', 'eligibility-definition']) {
        const d = p.locator('#' + id), s = d.locator('summary');
        assert.equal(await d.evaluate(e => e.open), false);
        await s.focus(); await p.keyboard.press('Enter');
        await p.waitForFunction(id => document.getElementById(id).open, id);
        assert(await d.locator('p').isVisible());
        assert(await s.evaluate(e => e === document.activeElement));
        assert.equal(p.url(), before, 'Opening help must not change filters');
        if (id === 'eligibility-definition') {
          assert((await d.innerText()).includes('not a guarantee'));
          assert((await d.innerText()).includes('"Rating counts"'));
        }
        await p.keyboard.press('Space');
        await p.waitForFunction(id => !document.getElementById(id).open, id);
      }
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await p.close();
    }
    console.log('PASS filter definitions: native keyboard disclosures in both themes at320/390/1440; no filter or URL mutation; eligibility is distinct from actual points movement');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
