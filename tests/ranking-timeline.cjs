const {chromium} = require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const url=(process.env.SITE_URL||'https://rugbyarchive.github.io/')+'rankings.html';
const archive='#source=archive&date=2021-07-19&unit=day',incoming='#source=world&date=2019-11-04&find=France&sort=rating&dir=-1';
const report=[];
(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
 for(const width of [390,1440])for(const action of ['play','previous','slider','sourcePlay']){
 const page=await browser.newPage({viewport:{width,height:860},isMobile:width===390,hasTouch:width===390,reducedMotion:'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
 await page.route(/cloudflareinsights|formspree/,r=>r.abort());
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.testLink=t}}));
 const held=new Promise(resolve=>page.route('**/data/rankings-official.js*',r=>resolve(r)));
 await page.goto(url+archive,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__TM&&document.querySelector('#copy-view-link'));
 if(!await page.locator('#slider').isVisible())await page.locator('#time-travel-toggle').click();
 if(action==='sourcePlay')await page.locator('#f-source [data-v=world]').click();
 else await page.evaluate(hash=>location.hash=hash,incoming);
 const r=await held;
 const snap=()=>page.evaluate(()=>{
  document.querySelector('#copy-view-link').click();const s=__TM.state();
  return {url:location.hash,copy:new URL(testLink).hash,date:document.querySelector('#datebox').value,source:s.source,unit:s.unit,play:document.querySelector('#play').getAttribute('aria-pressed'),overflow:document.documentElement.scrollWidth>innerWidth+1};
 });
 const item={width,action,errors,before:await snap()};report.push(item);
 if(action==='slider')await page.locator('#slider').press('ArrowLeft');
 else await page.locator(action==='previous'?'#previous':'#play').click();
 item.pending=await snap();
 await r.continue();await page.waitForFunction(()=>window.RUGBY_OFFICIAL?.snapshots?.length);await page.waitForTimeout(150);
 item.loaded=await snap();console.log(width,action,item.pending.date,item.loaded.source,item.loaded.date,item.loaded.play);
 assert.deepEqual(errors,[]);
 for (const v of [item.before,item.pending,item.loaded]) {
  const copy=new URLSearchParams(v.copy.slice(1));
  assert.equal(copy.get('date'),v.date);assert.equal(copy.get('source'),v.source);assert(!v.overflow);
 }
 if(action==='sourcePlay'){
  assert.equal(item.pending.play,'true');assert.equal(item.loaded.play,'false');
  assert.equal(item.loaded.source,'world');assert.equal(item.loaded.date,item.pending.date);
  await page.goBack();await page.waitForFunction(()=>__TM.state().source==='archive');
  item.back=await snap();assert.equal(item.back.date,item.pending.date);assert.equal(item.back.play,'false');
 }else{
  assert.equal(item.loaded.source,'archive');assert.equal(item.loaded.copy,item.loaded.url);
  assert.equal(item.pending.url,item.pending.copy);
  if(action==='play'){
   assert.equal(item.loaded.play,'true');
   await page.waitForFunction(()=>document.querySelector('#datebox').value!=='2021-07-19');
   await page.locator('#play').click();item.tick=await snap();
   assert.equal(item.tick.source,'archive');assert.equal(item.tick.play,'false');
   assert.equal(item.tick.copy,item.tick.url);assert(item.tick.date>'2021-07-19');
  }else{
   assert.equal(item.pending.date,'2021-07-18');assert.equal(item.loaded.date,item.pending.date);
  }
  const final=item.tick||item.loaded;
  const file=page.waitForEvent('download');await page.locator('#export').evaluate(el=>el.click());
  assert(fs.readFileSync(await (await file).path(),'utf8').includes(final.date));
  await page.reload();await page.waitForFunction(()=>!!window.__TM&&document.querySelector('#copy-view-link'));
  item.reloaded=await snap();assert.equal(item.reloaded.play,'false');
  assert.equal(item.reloaded.date,final.date);assert.equal(item.reloaded.copy,final.url);
 }
 assert.deepEqual(errors,[]);
 await page.close();
 }
}finally{fs.writeFileSync(process.env.TIMELINE_PROOF||'timeline-check.json',JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

