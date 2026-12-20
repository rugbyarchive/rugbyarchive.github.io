// Disputed results travel with the selected match. Reported crowds stay separate from numeric attendance.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.SITE_URL, id='SLE-GIN-2023-12-17-001';
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const [width,theme] of [[390,'terminal'],[1280,'light']]){
   const page=await b.newPage({viewport:{width,height:870},isMobile:width<700,hasTouch:width<700});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route(/cloudflareinsights|formspree/,r=>r.abort());
   await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
   const csv=async()=>{
    const pending=page.waitForEvent('download');
    await page.locator('#export').evaluate(el=>el.click());
    return fs.readFileSync(await(await pending).path(),'utf8');
   };
   const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.goto(base+'index.html#team=Sierra%20Leone&opp=Guinea&dateFrom=2023-12-17&dateTo=2023-12-17');
   await page.waitForFunction(()=>!!window.__ARCHIVE);
   assert.equal(await page.locator('#tablebody .review-flag').count(),1);
   assert.equal(await page.locator('#tablebody .date-uncertain').count(),1);
   const filtered=await csv();
   assert.match(filtered,/Winner and date under review/);
   assert(filtered.includes('Guinea is credited') && filtered.includes('Rugby International credits Sierra Leone'));
   assert(filtered.split(/\r?\n/).some(line=>line.startsWith('2023-12-17,,')&&line.endsWith(',TRUE,'+id)));
   await fits();
   await page.goto(base+'index.html#match='+id);
   const panel=page.locator(width===390?'.mobile-match':'.drawer');
   await panel.locator('.match-evidence .dnotes').first().waitFor({state:'visible'});
   assert.equal(await panel.locator('.match-review h4').first().innerText().then(t=>t.toLowerCase()),'winner and date under review');
   assert.match(await panel.locator('.match-evidence').first().innerText(),/winner is disputed/);
   assert.equal(await panel.locator('a[href$="/match/"]').count(),0);
   await fits();
   await page.goto(base+'head-to-head.html#a=Sierra%20Leone&b=Guinea&meetFrom=2023-12-17&meetTo=2023-12-17');
   await page.waitForFunction(()=>!!window.__H2H);
   assert(await page.locator('#comparison-reviews').isVisible());
   assert.equal(await page.locator('#comparison-reviews a[href$="'+id+'"]').count(),1);
   assert((await csv()).includes(id));await fits();
   await page.goto(base+'rankings.html#source=archive&date=2023-12-17');
   await page.waitForFunction(()=>!!window.__TM);
   for(const [date,expected]of [['2023-12-16',false],['2023-12-17',true]]){
    await page.evaluate(day=>__TM.set({date:day,unit:'day',dormant:'show',find:'Sierra Leone'}),date);
    const matches=page.locator('#ranking-reviews li:not([hidden]) a[href$="'+id+'"]');
    assert.equal(await matches.count(),Number(expected));
    const exported=await csv();
    assert.equal(exported.includes(id),expected);
    if(expected)assert(exported.includes('Winner and date under review'));
    await fits();
   }
   await page.goto(base+'index.html#team=Tonga&opp=Portugal&dateFrom=2026-07-18&dateTo=2026-07-18');
   await page.waitForFunction(()=>!!window.__ARCHIVE);
   const opener=await csv();
   assert.match(opener,/More than 4,000/);
   assert(!opener.includes('6,712'));
   assert.equal(await page.evaluate(()=>{const d=RUGBY_DATA;return d.rows.find(r=>r[d.fields.indexOf('match_id')]==='TON-PRT-2026-07-18-001')[d.fields.indexOf('attendance')];}),null);
   assert.deepEqual(errors,[]);await fits();await page.close();
   console.log('PASS',width,theme,'Bo review, filtered dates, archive replay, comparisons and crowd context');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
