const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.SITE_URL;
assert(base);

async function check(browser, mode, start, phone, touch) {
  const wide = { width:start, height:start < 900 ? 500 : 760 };
  const page = await browser.newPage({ viewport:wide, isMobile:touch, hasTouch:touch });
  const errors = [];
  page.setDefaultTimeout(18000);
  page.on('pageerror', e=>errors.push(e.message));
  await page.route(/cloudflareinsights|formspree/, r=>r.abort());
  await page.addInitScript(theme=>localStorage.setItem('rugby-theme',theme), touch?'light':'terminal');
  const settle = () => page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const visibleFocus = async selector => {
    await page.waitForFunction(sel=>{
      const el=document.activeElement;
      if (!el.matches(sel)) return false;
      const r=el.getBoundingClientRect();
      return r.width && r.left>=-1 && r.right<=innerWidth+1 && r.top>=-1 && r.bottom<=innerHeight+1 &&
        el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    },selector);
  };
  try {
    const follow=mode==='follow';
    const initial='KAZ-QAT-2026-12-09-001';
    const source = base+'index.html'+(mode==='pending'?'#team=France&match=ARG-TON-2019-09-28-001':follow?'#match='+initial:'');
    await page.goto(source,{waitUntil:'domcontentloaded'});
    const buttons=page.locator('#tablebody .expbtn');
    await buttons.first().waitFor();
    if (follow) await page.locator('#exp-'+initial+'[aria-expanded=true]').waitFor();
    const trigger=follow?page.locator('#exp-KAZ-IND-2026-12-12-001'):buttons.nth(2);
    const id=await trigger.getAttribute('id'), selector='#'+id;
    const drawer='#det-'+await trigger.getAttribute('data-exp');
    const active=page.locator(selector);
    const action=mode==='report'?'.report-link':'.copylink';
    const control=page.locator(drawer+' '+action);
    const dialog=page.locator('dialog.mobile-match[open]');
    if (mode==='second') await buttons.nth(4).press('Enter');
    await active.press('Enter');
    await page.waitForFunction(()=>!!window.RUGBY_MATCH_EVIDENCE);
    await settle();
    await control.waitFor();
    assert((await page.locator(drawer+' .copylink').getAttribute('data-link')).endsWith('#match='+id.slice(4)));
    const href=await control.getAttribute('href');
    const closed=mode==='closed', other=mode==='elsewhere', pending=mode==='pending';
    if (closed) await active.press('Enter');
    if (other) await buttons.first().focus();
    if (!closed && !other && mode!=='trigger') {
      await control.evaluate(el=>{el.scrollIntoView({block:'center',inline:'center'});el.focus({preventScroll:true});});
      await visibleFocus(drawer+' '+action);
    }
    const prior=page.url();
    await page.setViewportSize({width:phone,height:844});
    await page.waitForFunction(()=>!!window.__MOBILE_MATCH_OPEN);
    await settle();
    assert.equal(page.url(),prior);
    if (closed||other||pending) {
      assert.equal(await dialog.count(),0);
      if (pending) await page.locator('#chipset [data-pending-match]').waitFor();
    } else {
      await dialog.waitFor();
      assert((await dialog.locator('.copylink').getAttribute('data-link')).endsWith('#match='+id.slice(4)));
      assert.equal(await dialog.locator(action).getAttribute('href'),href);
      await visibleFocus('dialog.mobile-match '+(mode==='trigger'?'.mobile-match-head button':action));
      if (mode==='dismiss') await page.keyboard.press('Escape');
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    await page.setViewportSize(wide);
    await page.waitForFunction(()=>!window.__MOBILE_MATCH_OPEN);
    await settle();
    assert.equal(page.url(),prior);
    assert.equal(await dialog.count(),0);
    if (closed || mode==='dismiss') {
      assert.equal(await active.getAttribute('aria-expanded'),'false');
    } else if (!other && !pending) {
      await visibleFocus(mode==='trigger'?selector:drawer+' '+action);
      assert.equal(await active.getAttribute('aria-expanded'),'true');
      assert.equal(await control.getAttribute('href'),href);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS action resize',mode,start,phone,id);
  } catch (error) {
    console.error(mode,await page.evaluate(()=>{
      const a=document.activeElement, r=a.getBoundingClientRect();
      return [a.className,a.id,r.toJSON(),document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.className];
    }));
    throw error;
  } finally {await page.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const args of [
      ['copy',1280,390,false],['report',844,390,true],['trigger',701,700,false],
      ['follow',1280,390,false],['second',1280,320,false],['dismiss',844,390,true],['closed',1280,390,false],
      ['elsewhere',1280,390,false],['pending',1024,390,false],
    ]) await check(browser,...args);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

