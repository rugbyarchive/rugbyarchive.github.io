const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

async function check(browser, width, theme) {
  const base = process.env.SITE_URL;
  const phone = width < 700;
  const page = await browser.newPage({ viewport: { width, height: phone ? 750 : 900 },
    isMobile: phone, hasTouch: phone, reducedMotion:'reduce' });
  const errors = [];
  page.setDefaultTimeout(20000);
  page.on('pageerror', err => errors.push(err.message));
  await page.route(/cloudflareinsights|formspree/, r => r.abort());
  await page.addInitScript(value => {
    document.addEventListener('DOMContentLoaded', () => document.documentElement.setAttribute('data-theme', value));
  }, theme);
  const press = async locator => {
    await locator.scrollIntoViewIfNeeded();
    if (phone) await locator.tap();
    else { await locator.focus(); await page.keyboard.press('Enter'); }
  };
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  const urls = [];
  try {
    const match = 'ENGA-PRT-2024-02-25-001';
    for (const id of [match, '647']) {
      for (const path of ['index.html#match=', 'report.html?match=']) {
        await page.goto('about:blank');
        await page.goto(base + path + id);
        const reason = page.locator('a[href="about.html#leicester-2024"]');
        await reason.waitFor();
        const text = await reason.locator('..').innerText();
        assert.match(text, /England A v Portugal A/);
        assert.match(text, /senior national team/);
        assert.equal(await page.locator('#report-form:visible,.drawer:visible').count(),0);
        await fits();
        urls.push(path + id);
      }
    }
    await press(page.locator('a[href="about.html#leicester-2024"]'));
    const para = page.locator('#leicester-2024');
    await para.waitFor();
    assert.match(await para.textContent(), /91–5/);
    assert.equal(await para.locator('a').count(),4);
    assert.equal(await page.locator('[data-stat=matches]').first().textContent(),'11,368');
    await fits();
    let attempts = 0, allow;
    const gate = new Promise(r => { allow = r; });
    await page.route('**/data/rankings-official.js*', async route => {
      attempts += 1;
      if (attempts === 1) return route.abort('failed');
      await gate;
      return route.continue();
    });
    await page.goto(base + 'rankings.html#source=world&date=2024-04-20&find=Taiwan&dormant=show');
    const status = page.locator('#official-status');
    const retry = status.getByRole('button',{name:'Try again'});
    await retry.waitFor();
    const view = () => page.evaluate(() => ({
      source:window.__TM.state().source, term:document.getElementById('f-find').value,
      day:document.getElementById('datebox').value, rows:window.__TM.view().length,
      copy:new URL(window.RUGBY_RANKING_URL()).hash, focus:document.activeElement.id,
      control:document.activeElement.dataset.v || null,
    }));
    const failed = await view();
    assert.equal(failed.source, 'archive');
    assert.ok(!failed.copy.includes('source=world'));
    await press(retry);
    await page.waitForFunction(() => document.getElementById('official-status').textContent.includes('Loading'));
    const pending = await view();
    assert.equal(pending.source,'archive');
    assert.ok(!pending.copy.includes('source=world'));
    if (!phone) assert.equal(pending.control, 'world');
    allow();
    await page.waitForFunction(() => window.__TM.state().source === 'world');
    const empty = await view();
    assert.equal(empty.day,'2024-04-20');
    assert.equal(empty.term,'Taiwan');
    assert.equal(empty.rows,0);
    assert.match(empty.copy,/find=Taiwan/);
    const clear = page.getByRole('button', {name:'Clear team search',exact:true});
    await press(clear);
    const cleared = await view();
    assert.equal(cleared.term,'');
    assert.equal(cleared.day,empty.day);
    assert.equal(cleared.rows,112);
    assert.ok(!cleared.copy.includes('find='));
    await fits();
    assert.equal(attempts,2);
    assert.deepEqual(errors,[]);
    return {width,theme,urls,attempts,failed,pending,empty,cleared,errors};
  } finally { await page.close(); }
}
(async () => {
  const browser = await chromium.launch({channel:'msedge'});
  const results = [];
  try {
    for (const width of [390,1440]) for (const theme of ['terminal','light']) {
      results.push(await check(browser,width,theme));
    }
    if (process.env.SCOPE_PROOF) fs.writeFileSync(process.env.SCOPE_PROOF, JSON.stringify(results,null,2));
    console.log('Excluded match links and official search retry passed.');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode=1; });

