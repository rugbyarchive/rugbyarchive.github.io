const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const base = process.env.SITE_URL || 'http://127.0.0.1:8870/';
  try {
    for (const width of [320, 1440]) {
      for (const theme of ['terminal', 'light']) {
        const p = await browser.newPage({ viewport: { width, height: 900 } });
        await p.addInitScript(t => localStorage.setItem('rugby-theme', t), theme);
        await p.goto(base + 'index.html#match=NZL-BISL-1977-08-13-001');
        const button = p.locator('[data-recorded-references]:visible').first();
        await button.click();
        const panel = button.locator('xpath=following-sibling::div');
        await panel.getByText(/recorded locator: pp\.449\/453/).waitFor();
        assert.match(await panel.innerText(), /recorded locator: pp\.231-236/);
        assert.match(await panel.innerText(), /may refer to a tour or group of matches/);
        assert.match(await panel.innerText(), /have not been checked against this particular match/);
        assert.match(await panel.innerText(), /Printed and PDF page numbers can differ/);
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await p.evaluate(() => {
          RUGBY_RECORDED_REFERENCES.pages['NZL-BISL-1977-08-13-001'].griffiths1987 = ['<img src=x onerror="window.pageInjection=1">'];
        });
        await button.click(); await button.click();
        assert.match(await panel.innerText(), /<img src=x onerror=/);
        assert.equal(await panel.locator('img').count(), 0);
        assert.equal(await p.evaluate(() => window.pageInjection), undefined);
        await p.evaluate(() => { location.hash = 'match=IRE-SCO-1933-04-01-001'; });
        const unrelated = p.locator('[data-recorded-references="IRE-SCO-1933-04-01-001"]:visible').first();
        await unrelated.click();
        const text = await unrelated.locator('xpath=following-sibling::div').innerText();
        assert.match(text, /Godwin/);
        assert(!text.includes('recorded locator:'), 'Do not assign Phoenix pages to Godwin');
        await p.close();
      }
    }
    console.log('PASS recorded book pages: exact recorded locators, group-reference caveat, printed/PDF caveat, escaping, unrelated-page exclusion;320/1440 both themes');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
