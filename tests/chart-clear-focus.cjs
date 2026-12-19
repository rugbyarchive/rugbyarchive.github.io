const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.SITE_URL;assert(base);
 const browser=await chromium.launch({channel:'msedge',headless:true}),rows=[],problems=[];
 try{
 for(const [width,theme] of [320,390,1440].flatMap(w=>['light','terminal'].map(t=>[w,t]))){
 const p=await browser.newPage({viewport:{width,height:860},isMobile:width<700,hasTouch:width<700});
 p.setDefaultTimeout(45000);
 await p.route(/cloudflareinsights|formspree/,r=>r.abort());
 await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
 p.on('pageerror',e=>problems.push(e.message));
 for(const view of ['charts','matches'])for(const method of ['last','clear','between']){
 const hash=method==='last'?'team=Barbarians':'team=Barbarians&dateFrom=2026-06-27&dateTo=2026-06-27';
 await p.goto(''+base+'index.html?focus='+view+'-'+method+'#'+hash,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__ARCHIVE&&__ARCHIVE.state().team==='Barbarians');
 if(view==='charts'){await p.locator('[data-result-view=charts]').focus();await p.keyboard.press('Enter');await p.locator('#filter-charts').waitFor({state:'visible'});}
 const button=method==='clear'?p.locator('#chipclear'):p.locator('#chipset [data-chip]').first();
 await button.focus();assert(await button.evaluate(e=>document.activeElement===e));
 await p.keyboard.press('Enter');await p.waitForFunction(()=>!__ARCHIVE.state().team);await p.waitForTimeout(250);
 const state=()=>p.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id,chip:document.activeElement.getAttribute('data-chip'),table:!!document.querySelector('#tablewrap').getClientRects().length,view:document.querySelector('[data-result-view][aria-pressed=true]').dataset.resultView,count:document.querySelector('#chipset').querySelectorAll('[data-chip]').length,visible:!!document.activeElement.getClientRects().length}));
 const after=await state();
 const focused=await p.evaluate(()=>{const box=document.activeElement.getBoundingClientRect();return box.bottom>0 && box.top<innerHeight;});
 if(method==='between')assert.equal(after.chip,'0');else assert.equal(after.id,view==='charts'?'chart-summary':'tablewrap');
 assert.equal(after.view,view);assert(after.visible);assert(focused);await p.keyboard.press('Tab');const tab=await state();rows.push({width,theme,view,method,after,tab});
 console.log(width,view,method,after.tag,after.id,after.chip,after.table,tab.tag,tab.id);
 }
 await p.close();
 }
  assert.equal(rows.length,36);assert.deepEqual(problems,[]);
 }finally{if(process.env.CLEAR_FOCUS)fs.writeFileSync(process.env.CLEAR_FOCUS,JSON.stringify({version:browser.version(),rows,problems},null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
