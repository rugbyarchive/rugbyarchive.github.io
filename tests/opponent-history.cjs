const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const base = process.env.SITE_URL;
  assert(base);
  try {
    for (const width of [390, 1440, 320]) {
      const mobile = width < 700;
      const ctx = await browser.newContext({ viewport: { width, height: 826 }, isMobile: mobile, hasTouch: mobile });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(16000);
      await page.route(/cloudflareinsights|formspree/, r => r.abort());
      await page.addInitScript(theme => location.protocol.startsWith('http') && localStorage.setItem('rugby-theme', theme), width === 390 ? 'light' : 'terminal');
      const ready = () => page.waitForFunction(() => !!window.__H2H);
      const read = () => page.evaluate(() => ({
        hash: location.hash, query: document.getElementById('opp-find').value,
        count: Number(document.getElementById('oppcount').textContent),
        rows: Array.from(document.querySelectorAll('#oppbody .trow, #oppbody .mobile-opponent'), el => el.innerText),
        download: document.getElementById('export').textContent.trim(),
        overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth)
      }));
      const url = base + 'head-to-head.html#a=France';
      await page.goto(url);
      await ready();
      const original = await read();
      const box = page.locator('#opp-find');
      await box.fill('New');
      if (mobile) await page.selectOption('#mobile-opp-sort', '0');
      else await page.locator('[data-opp-sort="0"]').press('Enter');
      const filtered = await read();
      const args = new URLSearchParams(filtered.hash.slice(1));
      assert.equal(args.get('find'), 'New');
      assert.equal(args.get('oppSort'), '0');
      assert.equal(args.get('oppOrder'), 'asc');
      assert(filtered.count > 1 && filtered.count < original.count);
      assert.equal(filtered.rows.length, filtered.count);
      assert(filtered.rows.every(row => /new/i.test(row)));
      assert.equal(filtered.overflow, 0);
      assert.match(filtered.download, /all opponents/i);
      const link = await page.evaluate(() => location.href);
      const download = page.waitForEvent('download');
      await page.locator('#export').click();
      const csv = require('node:fs').readFileSync(await (await download).path(), 'utf8');
      assert(csv.includes('Export includes all opponents'));
      assert(csv.includes('Australia') && csv.includes('New Zealand'));
      if (mobile) await page.locator('.mobile-menu summary:visible').first().press('Enter');
      await page.locator((mobile ? '.mobile-nav' : '.mainnav') + ' a[href="about.html"]').press('Enter');
      await page.waitForURL('**/about.html');
      await page.goBack();
      await ready();
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      assert.deepEqual(await read(), filtered);
      await page.reload();
      await ready();
      assert.deepEqual(await read(), filtered);
      await page.goto('about:blank');
      await page.goto(link);
      await ready();
      assert.deepEqual(await read(), filtered);
      await box.fill('New & + % 日本');
      assert.equal(new URLSearchParams((await read()).hash.slice(1)).get('find'), 'New & + % 日本');
      await page.reload();
      await ready();
      assert.equal(await box.inputValue(), 'New & + % 日本');
      assert.equal((await read()).count, 0);
      await box.fill('');
      assert.equal((await read()).count, original.count);
      assert(!(await read()).hash.includes('find='));
      await page.goto(url);
      await page.waitForFunction(hash => location.hash === hash && document.getElementById('opp-find').value === '', original.hash);
      await page.waitForFunction(() => !document.getElementById('mobile-opp-sort') || document.getElementById('mobile-opp-sort').value === '1');
      assert.deepEqual(await read(), original);
      await page.goto(url + '&oppSort=10&find=foo');
      await page.locator('#link-notice').waitFor({ state: 'visible' });
      assert.equal((await read()).query, '');
      assert.equal((await read()).count, original.count);
      await page.goto(url + '&b=Japan');
      await page.locator('#rivalry').waitFor({state: 'visible'});
      assert(!page.url().includes('oppSort=') && !page.url().includes('find='));
      assert.deepEqual(errors, []);
      console.log('PASS opponent search, sort, return, CSV, links', width, original.count, filtered.count);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
