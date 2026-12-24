const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 const out=[];
 try{
  for (const width of [320,390,1440]) for (const source of ['archive','world']){
   const p=await b.newPage({viewport:{width,height:925},locale:'en-US',reducedMotion:'reduce',isMobile:width<700,hasTouch:width<700});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(24000);
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   const initial='2023-10-31',older='2019-10-22',unit=source==='archive'?'match':'snapshot';
   const fragment=day=>'#source='+source+'&date='+day+'&unit='+unit;
   const input=p.locator('#datebox');
   const snap=()=>p.evaluate(()=>{
     const date=document.querySelector('#datebox');
     const notices=['ranking-date-notice','ranking-link-notice'].map(id=>{const n=document.getElementById(id);return n&&!n.hidden?n.textContent:''});
     return {value:date.value,valid:date.validity.valid,focus:document.activeElement.id,described:date.getAttribute('aria-describedby'),notices,hash:location.hash,title:document.getElementById('asat-date').textContent,day:window.__TM.state().day,source:window.__TM.state().source};
   });
   const jump=async date=>{await p.evaluate(h=>location.hash=h,fragment(date));await p.waitForFunction(d=>document.querySelector('#datebox').value===d,date)};
   await p.goto(process.env.SITE_URL+'rankings.html'+fragment(initial));
   await p.waitForFunction(s=>window.__TM?.state().source===s&&document.querySelector('#datebox').value==='2023-10-31',source);
   if(!await input.isVisible())await p.locator('#time-travel-toggle').click();
   await jump(older);
   await input.focus();await p.keyboard.press('Delete');const partial=await snap();
   await p.goBack();await p.waitForFunction(()=>document.querySelector('#datebox').value==='2023-10-31');const back=await snap();
   await input.fill('');await p.goForward();await p.waitForFunction(()=>document.querySelector('#datebox').value==='2019-10-22');const forward=await snap();
   await input.fill('');await p.keyboard.press('Enter');const warning=await snap();
   await p.evaluate(h=>location.hash=h,fragment('2019-02-29'));
   await p.locator('#ranking-link-notice').waitFor({state:'visible'});const badLink=await snap();
   await input.fill('');await p.keyboard.press('Enter');const badEdit=await snap();
   await jump('2020-02-29');const fixed=await snap();
   await input.fill('');await p.evaluate(h=>location.hash=h,fragment('2019-02-29'));
   await p.locator('#ranking-link-notice').waitFor({state:'visible'});const badPartial=await snap();
   await input.press('Enter');const again=await snap();
   out.push({width,source,partial,back,forward,warning,badLink,badEdit,fixed,badPartial,again,errors});
   assert.equal(partial.value,'');assert.equal(back.hash,fragment(initial));assert.equal(forward.hash,fragment(older));
   assert.equal(fixed.hash,fragment('2020-02-29'));assert(!fixed.notices.some(Boolean));assert.deepEqual(errors,[]);
   assert.equal(back.value,initial);assert.equal(forward.value,older);
   for (const state of [back,forward,fixed]){
    assert(!state.notices.some(Boolean));assert.equal(state.described,null);
    assert.equal(state.source,source);
   }
   for(const state of [warning,badEdit]){
    assert.equal(state.value,older);assert.equal(state.notices[1],'');
    assert(state.notices[0].includes('22 October 2019'));assert.equal(state.described,'ranking-date-notice');
   }
   for(const [state,retained] of [[badLink,forward],[badPartial,fixed],[again,fixed]]){
    assert.equal(state.value,retained.value);assert.equal(state.hash,retained.hash);
    assert.equal(state.day,retained.day);assert.equal(state.title,retained.title);
    assert.equal(state.notices[0],'');assert.equal(state.described,null);
    assert(state.notices[1].includes('invalid ranking value'));
   }
   console.log(width,source,'alert counts',...[warning,badLink,badEdit,fixed,badPartial,again].map(t=>t.notices.filter(Boolean).length),'retained',badPartial.value);
   await p.close();
  }
 }finally{if(process.env.HISTORY_PROOF)fs.writeFileSync(process.env.HISTORY_PROOF,JSON.stringify(out,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
