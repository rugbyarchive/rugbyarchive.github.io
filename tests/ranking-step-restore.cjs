const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=process.env.SITE_URL||'https://rugbyarchive.github.io/';
const results=[];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 for(const width of [390,1440])for(const action of ['cancel','archive','world','back','incoming','failed']){
 const page=await browser.newPage({viewport:{width,height:875},isMobile:width<700,hasTouch:width<700});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(14500);
 await page.route(/cloudflareinsights|formspree/,r=>r.abort());
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.checkLink=t}}));
 const pending=['cancel','incoming','failed'].includes(action)?new Promise(resolve=>page.route('**/data/rankings-official.js*',r=>resolve(r))):null;
 const source=action==='world'?'world':'archive',select=s=>page.locator('#f-source button[data-v='+s+']').click();
 const snap=()=>page.evaluate(()=>{
  document.querySelector('#copy-view-link').click();
  const s=__TM.state();return {source:s.source,sort:s.sort,dir:s.dir,step:document.querySelector('#step-status').textContent,unit:s.unit,hash:location.hash,copy:new URL(checkLink).hash,busy:!document.querySelector('#official-status').hidden,overflow:document.documentElement.scrollWidth>innerWidth+1}
 });
 const out={width,action,errors};results.push(out);
 await page.goto(root+'rankings.html#source='+source+'&date=2025-03-01&unit=match&sort=rating&dir=-1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(s=>window.__TM?.state().source===s&&document.querySelector('#copy-view-link'),source);
 if(!await page.locator('#previous').isVisible())await page.locator('#time-travel-toggle').click();
 await page.locator('#previous').click();out.before=await snap();
 assert(out.before.hash.includes('after='),out.before.hash);
 if(pending){
  if(action==='incoming')await page.evaluate(()=>location.hash='source=world&date=2019-11-04&find=France');
  else await select('world');
  const r=await pending;out.loading=await snap();assert(out.loading.busy);
  if(action==='failed'){
   await r.abort();await page.locator('#official-status button').waitFor({state:'visible'});
  }
  await select('archive');
  if(action!=='failed'){await r.continue();await page.waitForFunction(()=>window.RUGBY_OFFICIAL?.snapshots?.length)}
 }
 else if(action==='back'){await select('world');await page.waitForFunction(()=>__TM.state().source==='world');await page.goBack();await page.waitForFunction(()=>__TM.state().source==='archive')}
 else await select(source);
 await page.waitForTimeout(175);out.after=await snap();
 console.log(width,action,out.before.step.slice(0,22),out.after.step.slice(0,22),out.after.sort,out.before.hash===out.after.hash);
 assert.equal(out.before.copy,out.before.hash);assert(!out.before.overflow);assert.equal(out.before.unit,'match');
 assert.equal(out.before.sort,'rating');assert.equal(out.before.dir,-1);assert.match(out.before.step,/After match 2 of 3/);
 assert.deepEqual(out.after,out.before);
 if(pending){
  assert.equal(out.loading.copy,out.before.hash);
  assert.match(await page.locator('#source-notice').textContent(),/place is unchanged/);
 }
 const dl=page.waitForEvent('download');await page.locator('#export').evaluate(b=>b.click());
 const csv=fs.readFileSync(await(await dl).path(),'utf8');assert(csv.includes('2025-03-01'));assert(csv.includes('descending'));
 await page.reload();await page.waitForFunction(s=>window.__TM?.state().source===s&&document.querySelector('#copy-view-link'),source);
 out.reopened=await snap();assert.deepEqual(out.reopened,out.before);assert.deepEqual(errors,[]);
 await page.close();
 }
 }finally{fs.writeFileSync(process.env.STEP_PROOF||'step-check.json',JSON.stringify(results,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
