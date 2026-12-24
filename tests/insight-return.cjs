// A copied match link stays portable. In-page visits preserve the search,
// the correct table (a win can appear twice) and keyboard focus.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.SITE_URL;
const proof=[];
const cases=[
 ['Guinea','Sierra Leone','2023-12-17','SLE-GIN-2023-12-17-001','#streak-list'],
 ['Guinea','Sierra Leone','2023-12-17','SLE-GIN-2023-12-17-001','#insight-content'],
 ['France','New Zealand','2023-09-08','FRA-NZL-2023-09-08-001','.streak-matches > details'],
 ['France','New Zealand','2023-09-08','FRA-NZL-2023-09-08-001','#insight-content']
];
(async()=>{
 const browser=await chromium.launch({channel:'msedge', headless:true});
 try {
  for(const width of [390,1440,320])for(const theme of ['terminal','light']){
   const phone=width<700,errors=[],rows=[];
   const page=await browser.newPage({viewport:{width,height:900},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'});
   page.setDefaultTimeout(10000);
   page.on('pageerror',e=>errors.push(e.message));
   await page.route(/cloudflareinsights|formspree/,r=>r.abort());
   await page.addInitScript(t=>{if(location.protocol.startsWith('http'))localStorage.setItem('rugby-theme',t);},theme);
   for(const [i,[team,opp,date,id,area]]of cases.entries()){
    const url=new URL('index.html#dateFrom='+date+'&dateTo='+date+'&team='+team+'&opp='+encodeURIComponent(opp),base);
    await page.goto('about:blank');
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__ARCHIVE&&window.__ARCHIVE.stats().played===1);
    if(!await page.locator('#analysis').isVisible())await page.locator('#statstoggle').click();
    const link=page.locator(area+' a[href="index.html#match='+id+'"]').first();
    const start=page.url();
    await page.evaluate(i=>{
     if(i>=2){
      for(const key of ['[data-streak-scope="tests"]','[data-insight-source="world"]','[data-insight-group="positions"]']){
       const control=document.querySelector(key);
       if(!control)throw Error('missing control '+key);
       control.click();
      }
     }
    },i);
    await link.evaluate(a=>{
     for(let e=a;e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true;
     a.scrollIntoView({block:'center',behavior:'instant'});
    });
    const href=await link.evaluate(a=>a.href);
    assert.equal(href,new URL('index.html#match='+id,base).href);
    if(i===0){
     const prevented=await link.evaluate(a=>{
      document.addEventListener('click',e=>{a.dataset.modified=String(e.defaultPrevented);e.preventDefault();},{once:true});
      a.dispatchEvent(new MouseEvent('click',{button:0,ctrlKey:true,bubbles:true,cancelable:true}));
      return a.dataset.modified;
     });
     assert.equal(prevented,'false');
    }
    const enter=async()=>{
     if(i===1){if(phone)await link.tap();else await link.click();}
     else{await link.focus();await page.keyboard.press('Enter');}
    };
    const button=phone?page.getByRole('button',{name:'Back to stats',exact:true}):page.locator('#exp-'+id+'[aria-expanded=true]');
    const verifyOpen=async()=>{
     await button.waitFor({state:'visible'});
     assert.equal(page.url(),start+'&match='+id);
     assert.equal(await page.evaluate(()=>__ARCHIVE.stats().played),1);
     if(!phone)assert.match(await button.getAttribute('aria-label'),/Return to stats/);
     assert.equal(await page.locator('.drawer:visible .copylink').first().getAttribute('data-link'),'/index.html#match='+id);
    };
    const verifyBack=async()=>{
     await page.waitForFunction(([area,href])=>document.activeElement?.closest(area)&&document.activeElement.href===href,[area,href]);
     assert.equal(page.url(),start);
     assert.equal(await page.locator('dialog.mobile-match[open]').count(),0);
     assert.equal(await page.locator('#exp-'+id+'[aria-expanded=true]').count(),0);
     const state=await page.evaluate(()=>{
      const r=document.activeElement.getBoundingClientRect();
      const selected=attr=>document.querySelector('['+attr+'][aria-pressed=true]')?.getAttribute(attr);
      return {count:__ARCHIVE.stats().played,team:__ARCHIVE.state().team,source:selected('data-insight-source'),group:selected('data-insight-group'),scope:selected('data-streak-scope'),visible:r.top>=0&&r.bottom<=innerHeight,overflow:document.documentElement.scrollWidth>innerWidth+1};
     });
     assert.deepEqual(state,{count:1,team,source:i>=2?'world':'archive',group:i>=2?'positions':'bands',scope:i>=2?'tests':'all',visible:true,overflow:false});
     return state;
    };
    console.log(width,theme,area,team);
    await enter();await verifyOpen();
    await page.goBack();const state=await verifyBack();
    if(i===0||i===3){await page.goForward();await verifyOpen();}
    else{await enter();await verifyOpen();}
    if(phone&&i===2)await page.keyboard.press('Escape');
    else if(phone)await button.tap();
    else await button.press('Enter');
    await verifyBack();
    if(process.env.INSIGHT_RETURN_PROOF&&i===2)await page.screenshot({path:process.env.INSIGHT_RETURN_PROOF.replace('.json','-'+width+'-'+theme+'.png')});
    rows.push({id,area,href,state});
   }
   assert.deepEqual(errors,[]);
   proof.push({width,theme,rows,errors});
   await page.close();
  }
  if(process.env.INSIGHT_RETURN_PROOF)fs.writeFileSync(process.env.INSIGHT_RETURN_PROOF,JSON.stringify(proof,null,2));
  console.log('PASS filters, returns and focus',proof.length);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
