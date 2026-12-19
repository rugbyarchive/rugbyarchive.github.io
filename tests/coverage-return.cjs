const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),items=[];
 const base=process.env.SITE_URL;assert(base);
 try{
  const src=base+'index.html#team=USA&opp=France&yearFrom=1920&yearTo=1920';
  for(const width of [390,1440,320]){
   const p=await b.newPage({viewport:{width,height:820},isMobile:width<700,hasTouch:width<700});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(22000);
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.addInitScript(v=>{if(location.protocol==='about:')return;localStorage.setItem('rugby-theme',v);window.addEventListener('pageshow',e=>window.lastShow=e.persisted)},width===390?'light':'terminal');
   const log=()=>p.evaluate(()=>({mode:document.querySelector('[data-result-view][aria-pressed=true]').dataset.resultView,count:document.querySelector('#rowcount').textContent,hash:location.hash,focus:document.activeElement.id||document.activeElement.getAttribute('href')||document.activeElement.tagName,metric:document.querySelector('#chart-metric').value,period:document.querySelector('#chart-group').value,bin:document.querySelector('#chart-period')?.selectedOptions[0]?.textContent,label:document.querySelector('#chart-title')?.innerText}));
   for(const mode of ['charts','matches']){
    await p.goto('about:blank');await p.goto(src);
    await p.waitForFunction(()=>!!window.__ARCHIVE);
    const link=p.locator('#selection-coverage a');
    if(mode==='charts'){
      await p.locator('[data-result-view="charts"]').press('Enter');
      await p.locator('#chart-group').selectOption('1');
      await p.locator('#chart-metric').selectOption('points');
      await p.locator('#chart-period').selectOption('0');
    }
    await link.focus();await p.waitForTimeout(120);
    const before=await log();assert.equal(before.mode,mode);
    await p.keyboard.press('Enter');await p.waitForURL('**/about.html#antwerp-final');
    await p.goBack();await p.waitForFunction(()=>!!window.__ARCHIVE);await p.waitForTimeout(450);
    const after=await log();
    const info=await p.evaluate(()=>({cached:window.lastShow,visible:[...document.activeElement.getClientRects()].every(a=>a.top>=0&&a.bottom<=innerHeight),consumed:!history.state?.archiveReturn}));
    console.log(width,mode,after.mode,after.focus,info);items.push({width,mode,before,after,info,errors});
    assert.deepEqual(after,before);assert(info.visible&&info.consumed);assert.deepEqual(errors,[]);
    await p.reload();await p.waitForFunction(()=>!!window.__ARCHIVE);assert.equal((await log()).mode,'matches');
   }
   // New tabs and modified clicks must not capture the source view.
   await p.locator('#selection-coverage a').evaluate(el=>{
     el.addEventListener('click',e=>e.preventDefault(),{once:true});
     el.dispatchEvent(new MouseEvent('click',{ctrlKey:true,cancelable:true,bubbles:true}));
   });
   assert(await p.evaluate(()=>!history.state?.archiveReturn));
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
