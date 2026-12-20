const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { fork } = require('node:child_process');
const assert = require('node:assert/strict');

(async () => {
  let url = process.env.SITE_URL, server, browser;
  const rows = [], errors = [];
  try {
    if (!url) {
      server = fork(path.join(__dirname, 'server.cjs'));
      url = await new Promise(resolve => server.once('message', resolve));
    }
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    for (const theme of ['terminal', 'light']) for (const source of ['archive', 'world']) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      page.on('pageerror', e => errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/, r => r.abort());
      await page.addInitScript(t => localStorage.setItem('rugby-theme',t), theme);
      await page.goto(new URL('rankings.html#source=' + source + '&date=2024-11-18',url).href);
      await page.waitForFunction(key => window.__TM?.state().source === key &&
        document.querySelector('.mobile-rank-tools #f-find'), source);
      const field = page.locator('#f-find');
      const settle = () => page.evaluate(async () => {
        for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
      });
      const resize = async width => {
        await page.setViewportSize({ width, height: 900 });
        await settle();
      };
      await settle();
      const date = await page.locator('#datebox').inputValue();
      assert.equal(date,'2024-11-18');
      const check = async (step, active, selection) => {
        await settle();
        const row = await page.evaluate(() => {
          const v = document.activeElement, f = document.querySelector('#f-find');
          const r = v.getBoundingClientRect();
          return {
            active: v.id || v.tagName, width: innerWidth,
            visible: !!(r.width && r.height && r.bottom > 0 && r.top < innerHeight),
            keyboard: v.matches(':focus-visible'), overflow: document.documentElement.scrollWidth - innerWidth,
            value: f.value, selection: [f.selectionStart, f.selectionEnd],
            open: document.querySelector('.tmoptions').open,
            date: document.querySelector('#datebox').value, source: window.__TM.state().source,
          };
        });
        rows.push({ theme, step, ...row });
        assert.equal(row.active, active, JSON.stringify(row));
        assert.equal(row.value, 'France');
        assert.equal(row.date, date);
        assert.equal(row.source, source);
        assert(row.overflow <= 1);
        if (active !== 'BODY') assert(row.visible && row.keyboard, JSON.stringify(row));
        if (selection) assert.deepEqual(row.selection, selection);
      };
      await field.focus();
      await page.keyboard.type('France');
      await page.keyboard.press('Shift+ArrowLeft');
      await check('search on phone', 'f-find', [5,6]);
      await resize(701);
      await check('search enters options', 'f-find', [5,6]);
      await page.keyboard.press('Escape');
      await check('escape during search', 'f-find', [5,6]);
      await page.keyboard.press('Home');
      await page.keyboard.press('Shift+ArrowRight');
      await resize(700);
      await check('search returns to phone', 'f-find', [0,1]);
      await page.keyboard.press('Tab');
      await check('phone jump', 'BUTTON');
      await resize(1100);
      await check('jump becomes table', 'tablewrap');
      await resize(390);
      await check('table stays focused', 'tablewrap');
      await field.focus();
      await field.evaluate(el => el.blur());
      await resize(1024);
      await check('do not reclaim blurred search', 'BODY');
      const summary = page.locator('.tmoptions > summary');
      await summary.focus();
      await summary.scrollIntoViewIfNeeded();
      await check('options before resize', 'SUMMARY');
      await resize(390);
      await check('options stay focused', 'SUMMARY');
      await page.close();
    }
    assert.equal(rows.length,40);
    assert.deepEqual(errors,[]);
    console.log('PASS ranking focus and date in both modes and themes. 40 observations.');
  } finally {
    if (process.env.RANK_RESIZE_LOG) fs.writeFileSync(process.env.RANK_RESIZE_LOG,
      JSON.stringify({ version: browser?.version(), rows, errors }, null, 2));
    if (server) server.kill();
    if (browser) await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
