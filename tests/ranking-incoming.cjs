const { chromium }=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=(process.env.SITE_URL||'https://rugbyarchive.github.io/')+'rankings.html';
const proof=[],incoming='#source=world&date=2019-11-04&find=France&sort=rating&dir=-1';
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true});
try{
for(const width of [390,1440])for(const scenario of ['date','sort','retry','retryEdit','failureEdit','unchanged']){
 const page=await b.newPage({viewport:{width,height:850},isMobile:width<700,hasTouch:width<700});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(11000);
 await page.route(/cloudflareinsights|formspree/,r=>r.abort());
 await page.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async v=>window.testShare=v}})});
 const queue=[];await page.route('**/data/rankings-official.js*',r=>{queue.push(r)});
 const wait=async()=>{for(let i=0;i<200&&!queue.length;i++)await page.waitForTimeout(30);assert(queue.length);return queue.shift()};
 const snap=async()=>page.evaluate(async()=>{
   document.querySelector('#copy-view-link').click();
   const s=__TM.state(),e=document.getElementById('official-status');
   return {actual:location.hash,copy:new URL(window.testShare).hash,date:document.querySelector('#datebox').value,sort:s.sort,dir:s.dir,source:s.source,team:s.find,status:e.hidden?'':e.textContent,overflow:document.documentElement.scrollWidth>innerWidth+1};
 });
 const edit=async()=>{if(scenario==='sort') await page.locator('button[data-key=team]').click();
 else {if(!await page.locator('#datebox').isVisible())await page.locator('#time-travel-toggle').click();await page.locator('#datebox').fill('2021-07-19');await page.locator('#datebox').press('Tab')}};
 const item={scenario,width,errors};proof.push(item);
 await page.goto(base+incoming,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!window.__TM&&document.getElementById('copy-view-link'));
 let r=await wait();item.initial=await snap();
 if(['retry','retryEdit','failureEdit'].includes(scenario)){
  await r.abort();const retry=page.getByRole('button',{name:'Try again',exact:true});await retry.waitFor();item.failed=await snap();
  if(scenario==='failureEdit')await edit();
  await retry.click();r=await wait();
 }
 if(['date','sort','retryEdit'].includes(scenario))await edit();
 item.pending=await snap();
 const done=page.waitForResponse(/rankings-official\.js/);await r.continue();await (await done).finished();
 await page.waitForFunction(()=>window.RUGBY_OFFICIAL?.snapshots?.length);await page.waitForTimeout(180);
 item.final=await snap();
 console.log(width,scenario,item.pending.actual,item.final.actual);
 {
  const same=v=>{const p=new URLSearchParams(v.copy.slice(1));assert.equal(p.get('source'),v.source);assert.equal(p.get('date'),v.date);assert.equal(p.get('sort')||'rank',v.sort);assert.equal(Number(p.get('dir')||'1'),v.dir);assert.equal(p.get('find')||'',v.team);assert(!v.overflow)};
  for(const v of [item.initial,item.pending,item.final,item.failed].filter(Boolean))same(v);
  assert.equal(item.initial.actual,incoming);assert.deepEqual(errors,[]);
  if(['date','sort','retryEdit'].includes(scenario)){
    assert.equal(item.final.source,'archive');assert.equal(item.final.actual,item.pending.actual);
    if(scenario==='sort')assert.equal(item.final.sort,'team');else assert.equal(item.final.date,'2021-07-19');
    const file=page.waitForEvent('download');await page.locator('#export').evaluate(el=>el.click());
    const text=fs.readFileSync(await (await file).path(),'utf8');assert(text.includes(item.final.date));item.exportDate=item.final.date;
    await page.reload();await page.waitForFunction(()=>!!window.__TM);item.restored=await snap();
    assert.equal(item.restored.actual,item.final.actual);same(item.restored);
  }else{
   assert.equal(item.final.source,'world');assert.equal(item.final.date,scenario==='failureEdit'?'2021-07-19':'2019-11-04');
   assert.equal(item.final.team,scenario==='failureEdit'?'':'France');
   if(scenario==='failureEdit'){await page.goBack();await page.waitForFunction(()=>__TM.state().source==='archive');item.back=await snap();same(item.back);assert.equal(item.back.date,'2021-07-19')}
  }
 }
 await page.close();
}
}finally{if(process.env.LINK_PROOF)fs.writeFileSync(process.env.LINK_PROOF,JSON.stringify(proof,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
