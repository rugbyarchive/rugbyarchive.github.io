const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.SITE_URL,proof=[];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const id='FRA-NZL-2023-09-08-001';
  const hash='#dateFrom=2023-09-08&dateTo=2023-09-08&team=France&opp=New%20Zealand';
  for(const width of [1440,390]){
   const phone=width<700,errors=[];
   const page=await browser.newPage({viewport:{width,height:890},reducedMotion:'reduce',hasTouch:phone,isMobile:phone});
   await page.route(/formspree|cloudflareinsights/,r=>r.abort());
   page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(6000);
   const row=page.locator('#exp-'+id);
   for(const scenario of ['normal','same','edited','preopened']){
    if(phone&&scenario==='preopened')continue;
    await page.goto('about:blank');
    await page.goto(new URL('index.html'+hash+(scenario==='same'?'&match='+id:''),base).href);
    await page.waitForFunction(()=>window.__ARCHIVE&&__ARCHIVE.stats().played===1);
    if(scenario==='same'&&phone){
     await page.getByRole('button',{name:'Back to matches',exact:true}).click();
     await page.evaluate(id=>history.replaceState(null,'',location.href+'&match='+id),id);
    }
    if(scenario==='preopened')await row.click();
    if(!await page.locator('#analysis').isVisible())await page.locator('#statstoggle').click();
    const start=page.url(),link=page.locator('#streak-list a').first();
    await link.evaluate(a=>{for(let e=a;e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true;});
    const before=await row.getAttribute('aria-expanded');
    await link.click();
    const back=phone?page.getByRole('button',{name:'Back to stats'}):row;
    await back.waitFor({state:'visible'});
    if(scenario==='edited')await page.evaluate(()=>__ARCHIVE.setFilters({opp:''}));
    else assert.equal(page.url(),new URL('index.html'+hash+'&match='+id,base).href);
    if(scenario==='preopened')await back.click();
    else await page.goBack();
    const restored=await page.waitForFunction(()=>!!document.activeElement.closest('#streak-list'),null,{timeout:2200}).then(()=>true,()=>false);
    const result=await page.evaluate(()=>({focus:document.activeElement.tagName+'.'+document.activeElement.className,team:__ARCHIVE.state().team,opp:__ARCHIVE.state().opp,dialog:!!document.querySelector('.mobile-match[open]')}));
    const after=await row.getAttribute('aria-expanded');
    proof.push({width,scenario,before,after,restored,sameQuery:page.url()===start,result,errors});
    console.log(width,scenario,before,after,restored,result.focus,page.url()===start);
    if(scenario==='same'&&restored){
     await page.goForward();
     if(phone)await page.getByRole('button',{name:'Back to stats'}).waitFor({state:'visible'});
     else await page.waitForFunction(()=>document.activeElement.matches('.expbtn'));
    }
   }
   await page.close();
  }
  if(process.env.RETURN_HISTORY_PROOF)fs.writeFileSync(process.env.RETURN_HISTORY_PROOF,JSON.stringify(proof,null,2));
  for(const r of proof){
   assert(r.restored&&r.sameQuery&&r.before===r.after&&!r.result.dialog,JSON.stringify(r));
   assert.equal(r.result.team,'France');assert.equal(r.result.opp,'New Zealand');
   assert.deepEqual(r.errors,[]);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
