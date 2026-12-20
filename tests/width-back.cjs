const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = process.env.SITE_URL;
assert(base);
const key = 'ARG-TON-2019-09-28-001';

async function check(browser, width, narrow, touch) {
  const page = await browser.newPage({
    viewport: { width, height: touch ? 390 : 760 }, isMobile: touch, hasTouch: touch,
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/cloudflareinsights|formspree/, route => route.abort());
  page.setDefaultTimeout(14000);
  const source = base + 'index.html#team=France&match=' + key;
  const action = page.getByRole('link', { name: 'Show match without filters' });
  const use = el => touch ? el.tap() : el.press('Enter');
  try {
    await page.goto(source, { waitUntil: 'domcontentloaded' });
    await action.waitFor();
    await use(page.locator('[data-result-view="charts"]'));
    await page.locator('#chart-metric').selectOption('points');
    await page.locator('#chart-period').selectOption('2');
    const before = await page.evaluate(() => window.FilterCharts.chartState());
    assert.equal(before.mode, 'charts');
    assert(Number.isInteger(before.period));
    await use(action);
    await page.locator('#tablebody .drawer:visible').first().waitFor();
    await page.setViewportSize({ width: narrow, height: touch ? 844 : 520 });
    const dialog = page.locator('dialog.mobile-match[open]');
    await dialog.waitFor();
    await page.waitForFunction(() => document.activeElement.closest('dialog.mobile-match[open]'));
    await page.goBack({ waitUntil: 'commit' });
    await action.waitFor();
    await dialog.waitFor({ state: 'detached' });
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal(page.url(), source);
    assert.equal(await page.locator('#f-team').inputValue(), 'France');
    assert.deepEqual(await page.evaluate(() => window.FilterCharts.chartState()), before);
    assert(await action.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el === document.activeElement && r.top >= -1 && r.bottom <= innerHeight + 1 &&
        r.left >= -1 && r.right <= innerWidth + 1 &&
        el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }));

    // Moving focus to another control during Back must still take precedence.
    await page.setViewportSize({ width, height: touch ? 390 : 760 });
    await use(action);
    await page.locator('#tablebody .drawer:visible').first().waitFor();
    await page.setViewportSize({ width: narrow, height: touch ? 844 : 520 });
    await dialog.waitFor();
    await page.evaluate(() => window.addEventListener('hashchange', () => {
      document.getElementById('chipclear').focus();
    }, { once: true }));
    await page.goBack({ waitUntil: 'commit' });
    await action.waitFor();
    await dialog.waitFor({ state: 'detached' });
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal(await page.evaluate(() => document.activeElement.id), 'chipclear');
    assert.equal(page.url(), source);
    assert.deepEqual(errors, []);
    console.log('PASS narrowed Back and focus override', width, narrow, touch);
  } finally { await page.close(); }
}

async function widen(browser, {start,wide,id,via,canonical=id,closed=false,manual=false}) {
  const page = await browser.newPage({viewport:{width:start,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  await page.route(/cloudflareinsights|formspree/,r=>r.abort());
  page.setDefaultTimeout(19000);
  try {
    const url=base+'index.html?via=share'+(manual?'':'#'+(via?'team=France&':'')+'match='+id);
    await page.goto(url, {waitUntil:'domcontentloaded'});
    const action=page.getByRole('link',{name:'Show match without filters'});
    const dialog=page.locator('dialog.mobile-match[open]');
    if(via) {
      await action.waitFor();
      await page.locator('[data-result-view="charts"]').tap();
      await page.locator('#chart-metric').selectOption('points');
      await page.locator('#chart-period').selectOption('2');
      await action.tap();
    }
    if(manual) {
      const first=page.locator('#tablebody .expbtn').first();
      await first.waitFor();
      canonical=(await first.getAttribute('id')).slice(4);
      await first.tap();
    }
    await dialog.waitFor();
    assert((await dialog.locator('.copylink').first().getAttribute('data-link')).endsWith('#match='+canonical));
    if (closed) {
      await page.getByRole('button',{name:'Back to matches'}).tap();
      await dialog.waitFor({state:'hidden'});
    }
    const target=page.url();
    await page.setViewportSize({width:wide,height:390});
    await page.waitForFunction(()=> !window.__MOBILE_MATCH_OPEN);
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const drawer=page.locator('#tablebody .drawer:visible');
    assert.equal(page.url(),target);
    assert.equal(await dialog.count(),0);
    if (closed) {
      assert.equal(await drawer.count(),0);
      assert(!page.url().includes('match='));
    } else {
      assert.equal(await drawer.count(),1,canonical);
      assert((await drawer.locator('.copylink').first().getAttribute('data-link')).endsWith('#match='+canonical));
      await page.waitForFunction(id=>document.activeElement?.id==='exp-'+id,canonical);
      const state=await page.evaluate(()=>{
        const el=document.activeElement,r=el.getBoundingClientRect();
        return [el.getAttribute('aria-expanded'),r.top>=-1&&r.bottom<=innerHeight+1&&r.left>=-1&&r.right<=innerWidth+1,document.documentElement.scrollWidth-innerWidth];
      });
      assert.deepEqual(state,['true',true,0]);
      if(via) {
        await page.goBack({waitUntil:'commit'});
        await action.waitFor();
        await page.waitForFunction(()=>document.activeElement===document.querySelector('#chipset .fchip.warn a'));
        const chart=await page.evaluate(()=>window.FilterCharts.chartState());
        assert(chart.mode==='charts'&&chart.metric==='points'&&Number.isInteger(chart.period));
        assert.equal(page.url(),url);
      } else {
        await page.keyboard.press('Enter');
        await drawer.waitFor({state:'hidden'});
        assert(!page.url().includes('match='));
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS wide return',start,wide,canonical,{via,closed,manual});
  } finally { await page.close(); }
}
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    await check(browser, 1280, 700, false);
    await check(browser, 844, 390, true);
    const id='ARG-TON-2019-09-28-001';
    for(const args of [
      {start:390,wide:844,id,via:true},
      {start:700,wide:701,id},
      {start:390,wide:1280,id:'AUS-RSA-2021-09-12-001',canonical:'AUS-RSA-2021-09-11-001'},
      {start:320,wide:844,id,manual:true},
      {start:390,wide:844,id,closed:true},
    ]) {
      await widen(browser,args);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
