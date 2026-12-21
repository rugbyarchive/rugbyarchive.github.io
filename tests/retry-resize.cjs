const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const id = 'KAZ-IND-2026-12-12-001';
const retry = '[data-evidence-retry="'+id+'"]';
async function exercise(browser, start, end) {
  const phone = start <= 700;
  const page = await browser.newPage({viewport:{width:start,height:860},isMobile:phone,hasTouch:phone});
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(v=>localStorage.setItem('rugby-theme',v),phone?'light':'terminal');
  await page.route(/cloudflareinsights|formspree/,r=>r.abort());
  let count=0,fail;
  const waiting = new Promise(resolve=>{fail=resolve;});
  await page.route('**/data/match-evidence.js*',async r=>{
    if (++count===1) return r.abort();
    if (count===2) {await waiting;return r.abort();}
    await r.continue();
  });
  async function focused(width,selector) {
    await page.waitForFunction(({width,selector})=>{
      const a=document.activeElement, r=a.getBoundingClientRect();
      return !!document.querySelector('dialog.mobile-match[open]')===(width<=700) &&
        a.matches(selector) && r.width && r.top>=-1 && r.bottom<=innerHeight+1 &&
        a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    },{width,selector});
    assert.equal(new URL(page.url()).hash,'#match='+id);
  }
  try {
    await page.goto(process.env.SITE_URL+'index.html#match='+id,{waitUntil:'domcontentloaded'});
    await page.locator(retry+':visible').evaluate(a=>{a.scrollIntoView({block:'center'});a.focus();});
    await focused(start,retry);
    await page.setViewportSize({width:end,height:820});
    await focused(end,retry);
    assert.equal(count,1);
    await page.keyboard.press('Enter');
    await page.locator('.match-evidence [role=status]:visible').filter({hasText:'Loading'}).waitFor();
    await focused(end,'.match-evidence h4');
    await page.setViewportSize({width:start,height:860});
    await focused(start,'.match-evidence h4');
    fail();
    await focused(start,retry);
    await page.keyboard.press('Enter');
    await page.locator('.match-evidence h4:visible').filter({hasText:'Sources and uncertainty'}).waitFor();
    await focused(start,'.match-evidence h4');
    await page.setViewportSize({width:end,height:820});
    await focused(end,'.match-evidence h4');
    await page.keyboard.press('Tab');
    await focused(end,'.match-evidence a');
    assert.equal(count,3);
    assert.deepEqual(errors,[]);
    console.log('PASS retry crossing',start,end);
  } finally {fail();await page.close();}
}
(async()=>{
  const b=await chromium.launch({channel:'msedge',headless:true});
  try {
    for(const [a,z] of [[1280,390],[390,1280],[701,700],[320,844]]) await exercise(b,a,z);
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
