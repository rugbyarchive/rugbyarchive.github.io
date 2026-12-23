const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=process.env.SITE_URL||'https://rugbyarchive.github.io/';
const results=[];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [390,1440]){
   const p=await browser.newPage({viewport:{width,height:930},isMobile:width<700,hasTouch:width<700});p.setDefaultTimeout(14000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   const result={width,errors};results.push(result);
   const url=date=>root+'rankings.html#source=archive&date='+date+'&unit=match';
   const open=async()=>{const closed=p.locator('#tmcontext:not([open]) > summary');if(await closed.count())await closed.click()};
   const snap=()=>p.evaluate(()=>{
    const label=document.querySelector('#recent-label'),r=document.querySelector('#k-recent'),a=document.activeElement;
    return {card:r.innerText,label:label.innerText,step:document.querySelector('#step-status').textContent,
     focus:a.getAttribute('href')||a.id||a.tagName,overflow:document.documentElement.scrollWidth>innerWidth+1||r.scrollWidth>r.clientWidth+1,
     links:Array.from(r.querySelectorAll('a'),x=>x.getAttribute('href'))}
   });
   await p.goto(url('1899-01-07'));await p.waitForFunction(()=>window.__TM);await open();
   result.wales=await snap();
   const file=async()=>{const dl=p.waitForEvent('download');await p.locator('#export').evaluate(b=>b.click());
    return fs.readFileSync(await(await dl).path(),'utf8').split(/\r?\n/).find(x=>/^"?Step"?,/.test(x))};
   result.download=await file();
   assert(result.download.includes('Date uncertain'));assert(result.wales.card.includes('Wales 26–3 England'));
   const match='index.html#match=SLE-GIN-2023-12-17-001';
   const link=p.locator('#k-recent a[href="'+match+'"]');
   await p.goto(url('2023-12-17'));await open();await link.waitFor();await link.focus();
   result.review=await snap();
   await p.evaluate(()=>location.hash+='&find=Scotland');
   await p.waitForFunction(()=>window.__TM.state().find==='Scotland');
   result.filtered=await snap();
   await link.focus();await p.goBack();await p.waitForFunction(()=>window.__TM.state().find==='');
   result.back=await snap();
   await link.focus();await p.goBack();await p.waitForFunction(()=>document.querySelector('#datebox').value==='1899-01-07');
   result.removed=await snap();
   await p.goto(url('2025-02-09'));await p.waitForFunction(()=>document.querySelector('#datebox').value==='2025-02-09');result.known=await snap();
   console.log(width,result.wales.card.slice(0,85),result.filtered.focus,result.back.focus,result.removed.focus,result.known.label);
   {
    assert.match(result.wales.card,/Date uncertain/i);assert.match(result.wales.label,/uncertain/i);
    assert.equal(result.review.focus,match);assert.equal(result.filtered.focus,match);assert.equal(result.back.focus,match);
    assert.equal(result.removed.focus,'recent-label');assert.equal(result.removed.card,result.wales.card);
    assert(!/uncertain/i.test(result.known.label+result.known.card));assert(!result.known.links.length);
    assert(Object.values(result).filter(v=>v?.card).every(v=>!v.overflow));assert.deepEqual(errors,[]);
   }
   await p.close();
  }
 }finally{if(process.env.RECENT_PROOF)fs.writeFileSync(process.env.RECENT_PROOF,JSON.stringify(results,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
