const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=process.env.SITE_URL;
const context={window:{}};
for(const name of ['archive-data','match-evidence']){
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../data/'+name+'.js'),'utf8'),context);
}
const data=context.window.RUGBY_DATA,field=data.fields.indexOf('match_id');
const [id,other]=data.rows.map(row=>row[field]).filter(mid=>mid.includes('-2010-')&&!context.window.RUGBY_MATCH_EVIDENCE[mid]);
assert(id&&other);
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const [width,theme] of [[390,'terminal'],[1280,'light'],[320,'light'],[1440,'terminal']]){
   const page=await b.newPage({viewport:{width,height:836},isMobile:width<701,hasTouch:width<701});
   await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   let release,attempt=0;
   const proceed=new Promise(r=>{release=r;});
   await page.route(/cloudflareinsights|formspree/,r=>r.abort());
   await page.route('**/data/match-evidence.js*',async r=>{
     if(++attempt===1)return r.abort();
     await proceed;await r.continue();
   });
   await page.route(/cloudflareinsights|formspree/,r=>r.abort());
   await page.goto(base+'index.html',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!window.__ARCHIVE);
   await page.evaluate(mid=>{location.hash='match='+mid;},id);
   const panel=page.locator(width<701?'dialog.mobile-match[open]':'.drawer:visible').first();
   const button=panel.locator('[data-evidence-retry]');
   await button.waitFor({state:'visible',timeout:9500});await button.focus();await button.press('Enter');
   await panel.locator('.match-evidence [role=status]').filter({hasText:'Loading'}).waitFor({state:'visible'});
   release();
   await page.waitForFunction(()=>window.RUGBY_MATCH_EVIDENCE && !document.querySelector('[data-evidence-retry]')&&!document.querySelector('.match-evidence [role="status"]'));
   const test=await page.evaluate(id=>{
    const el=document.activeElement,r=el.getBoundingClientRect();
    return {loaded:!!window.RUGBY_MATCH_EVIDENCE,noRecord:!window.RUGBY_MATCH_EVIDENCE[id],target:el.tagName,focus:el.className,text:el.textContent.trim().slice(0,55),found:!!el.closest('.match-evidence'),visible:r.top>=-1&&r.bottom<=innerHeight+1,overflow:document.documentElement.scrollWidth-innerWidth};
   },id);
   console.log(width,theme,JSON.stringify(test));
   assert(test.loaded&&test.noRecord);assert.equal(attempt,2);assert.deepEqual(errors,[]);
   {
    assert(test.visible&&test.found&&test.overflow<=1);
    assert.equal(test.target,'H4');assert.match(test.text,/No additional notes for this match/);
    assert.equal(await page.locator('[data-evidence-retry]').count(),0);
    await page.evaluate(mid=>{location.hash='match='+mid;},other);
    await page.waitForFunction(mid=>document.body.innerText.includes(mid),other);
    assert.equal(await page.getByText('No additional notes for this match',{exact:true}).count(),0);
    assert.equal(attempt,2);
   }
   await page.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
