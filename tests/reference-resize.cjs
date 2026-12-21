const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.SITE_URL;
const id = 'KAZ-IND-2026-12-12-001';
const group = '[data-reference-panel="' + id + '"]';
const toggle = '[data-recorded-references="' + id + '"]';

async function test(browser, desktop, phone, touch) {
  const page = await browser.newPage({
    viewport:{width:desktop,height:760}, hasTouch:touch, isMobile:touch,
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(15000);
  await page.addInitScript(theme => localStorage.setItem('rugby-theme',theme),touch?'light':'terminal');
  try {
    await page.goto(base+'index.html#match='+id);
    const button = page.locator(toggle+':visible');
    await button.press('Enter');
    await page.waitForFunction(()=>!!(window.RUGBY_MATCH_EVIDENCE && window.RUGBY_RECORDED_REFERENCES));
    const link = page.locator(group+' a:visible').nth(1);
    const href = await link.getAttribute('href');
    const evidence = page.locator('.drawer:visible .match-evidence a[href="'+href+'"]:visible');
    // The same URL in two lists is required to expose the original regression.
    assert.equal(await evidence.count(),1);
    const hash = page.url();
    async function resize(width, selector, expanded) {
      await page.setViewportSize({width,height:width===phone?844:760});
      await page.waitForFunction(({mobile,selector,expanded,href,toggle})=>{
        const modal = document.querySelector('dialog.mobile-match[open]');
        if (!!modal!==mobile) return false;
        const el = document.activeElement;
        if (!el.matches(selector) || (el.matches('a') && el.getAttribute('href')!==href)) return false;
        const drawer = el.closest('.drawer');
        if (drawer?.querySelector(toggle)?.getAttribute('aria-expanded')!==String(expanded)) return false;
        const rect = el.getBoundingClientRect();
        return rect.width && rect.top>=-1 && rect.bottom<=innerHeight+1 &&
          el.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2));
      },{mobile:width===phone,selector,expanded,href,toggle});
      assert.equal(page.url(),hash);
    }
    await button.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    // Locate the current link and check focus inside one document evaluation.
    // Scroll can replace nodes between Playwright locator resolution and evaluateAll.
    const focused=index=>page.evaluate(({selector,index})=>{
      const list=Array.from(document.querySelectorAll(selector+' a')).filter(a=>a.getClientRects().length);
      return list[index]===document.activeElement;
    },{selector:group,index});
    assert(await focused(1));
    await resize(phone,group+' a',true);
    await resize(desktop,group+' a',true);
    await page.keyboard.press('Shift+Tab');
    assert(await focused(0));
    await evidence.focus();
    await resize(phone,'.match-evidence a',true);
    await resize(desktop,'.match-evidence a',true);
    await button.press('Enter');
    await resize(phone,toggle,false);
    await resize(desktop,toggle,false);
    assert.equal(await page.locator(group+' a:visible').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS reference lists',desktop,phone,touch);
  } finally { await page.close(); }
}
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try {
    await test(browser,1280,390,false);
    await test(browser,701,700,false);
    await test(browser,844,320,true);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
