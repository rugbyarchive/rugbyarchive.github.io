const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const root = process.env.SITE_URL;
(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const width of [1440,390,320]) {
      const page = await browser.newPage({viewport:{width,height:844}});
      page.setDefaultTimeout(10000);
      await page.route(/cloudflareinsights|formspree/, r => r.abort());
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const theme = async name => {
        const button = page.locator('.themeswitch [data-theme="'+name+'"]');
        await button.evaluate(n => n.click());
        assert.equal(await button.getAttribute('aria-pressed'),'true');
        await page.waitForTimeout(100);
      };
      await page.goto(root+'about.html');
      for (const mode of ['terminal','light']) {
        await theme(mode);
        const sizes = await page.locator('main summary').evaluateAll(items =>
          items.map(n => [n.innerText.trim(), n.getBoundingClientRect().height]));
        assert(sizes.length>=6 && sizes.every(([s,h]) => s && h >= (width>700? 32:44)),JSON.stringify(sizes));
        const japan = page.locator('.japan-pacific > summary');
        await japan.focus();
        await page.keyboard.press('Enter');
        assert(await japan.evaluate(n => n.parentElement.open));
        await page.keyboard.press('Enter');
        assert.equal(await japan.evaluate(n => n.parentElement.open),false);
      }
      await page.goto(root+'index.html#match=FRA-AUS-2023-08-27-001');
      const panel = page.locator('[data-reference-panel]:visible').first();
      const toggle = panel.locator('button');
      await toggle.click();
      await panel.locator('a').first().waitFor();
      for (const mode of ['terminal','light']) {
        await theme(mode);
        const links = page.locator('[data-reference-panel]:visible a:visible, .drawer .report-link:visible');
        const targets = await links.evaluateAll(items => items.map(n => {
          const r = n.getBoundingClientRect();
          return [n.innerText.trim(),r.width,r.height,n.href,r.top,r.bottom];
        }));
        assert(targets.length>=12 && targets.every(([s,w,h,a]) => s && w>=24 && h>=(width>700 ? 24:44) && /^https?:/.test(a)),JSON.stringify(targets));
        for(let j=1;j<targets.length;j++) assert(targets[j][4]>=targets[j-1][5]-0.5);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        console.log('PASS',width,mode,targets.length,'links, including report, with minimum height',Math.min(...targets.map(t=>t[2])));
      }
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      assert.equal(await panel.locator('a:visible').count(),0);
      assert.deepEqual(errors,[]);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });

