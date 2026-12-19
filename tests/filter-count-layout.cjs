const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.SITE_URL;assert(base);
 const b=await chromium.launch({channel:'msedge',headless:true}),results=[],errors=[];
 try{
 for(const [width,theme]of [320,390,1440].flatMap(w=>['light','terminal'].map(t=>[w,t]))){
 const p=await b.newPage({viewport:{width,height:850},isMobile:width<700,hasTouch:width<700});
 await p.route(/cloudflareinsights|formspree/,r=>r.abort());await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'index.html?check=count#team=Japan');await p.waitForFunction(()=>window.__ARCHIVE?.state().team==='Japan');await p.evaluate(()=>document.fonts.ready);
 const count=p.locator('#match-controls .count');
 for(const mode of ['normal','spacing','large']){
 if(mode==='spacing')await p.addStyleTag({content:'#match-controls .count, #match-controls .count * {line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}'});
 if(mode==='large')await p.addStyleTag({content:'#match-controls .count, #match-controls .count * {font-size:24px!important}'});
 for(const [key,x]of [['many',{team:'Japan'}],['one',{team:'Barbarians',dateFrom:'2026-06-27',dateTo:'2026-06-27'}],['zero',{team:'Japan',dateFrom:'2026-06-27',dateTo:'2026-06-27'}],['all',{}]]){
 await p.evaluate(f=>{__ARCHIVE.reset();__ARCHIVE.setFilters(f)},x);await p.waitForTimeout(50);
 const ax=await count.ariaSnapshot();
 const v=await count.evaluate(c=>{
 const parent=c.parentElement, r=c.getBoundingClientRect(), q=parent.getBoundingClientRect(), unit=document.getElementById('result-unit'),pct=document.getElementById('pctall');
 const bounds=[...c.querySelectorAll('b,span')].flatMap(el=>Array.from(el.getClientRects())).filter(x=>x.width);
 return {right:Math.round(Math.max(...bounds.map(b=>b.right))),box:Math.round(q.right),cut:Math.round(Math.max(0,...bounds.map(b=>b.right-Math.min(innerWidth,q.right)))),overflow:document.documentElement.scrollWidth-innerWidth,oversize:Math.max(c.scrollWidth-c.clientWidth,parent.scrollWidth-parent.clientWidth),text:c.innerText,expected:[document.getElementById('rowcount').innerText,unit.innerText,pct.innerText].join(' ').trim(),unitSize:getComputedStyle(unit).fontSize,hold:getComputedStyle(c).whiteSpace};
 });
 results.push({width,theme,mode,key,ax,...v});
 }
 }
 console.log(width,theme,results.slice(-12).filter(x=>x.cut||x.overflow>1||x.oversize>1).map(x=>[x.mode,x.key,x.cut,x.oversize]),results.slice(-12).filter(x=>x.ax!=='- text: '+x.expected).length);await p.close();
 }
 assert.deepEqual(errors,[]);assert.equal(results.length,72);
 for(const r of results){
   assert.equal(r.ax,'- text: '+r.expected);
   assert.equal(r.text.replace(/\s+/g,' '),r.expected);
   assert(r.cut<=1&&r.overflow<=1&&r.oversize<=1,JSON.stringify(r));
   if(r.key==='one')assert(r.expected.startsWith('1 match of '));
   if(r.key==='many')assert(r.expected.includes(' matches of '));
   if(r.key==='zero')assert(r.expected.startsWith('0 matches of '));
   if(r.key==='all')assert(!r.expected.includes(' of '));
   if(r.mode==='large')assert.equal(r.unitSize,'24px');
 }
 console.log('PASS 72 result count checks');
 }finally{if(process.env.COUNT_LAYOUT)fs.writeFileSync(process.env.COUNT_LAYOUT,JSON.stringify({browser:b.version(),results,errors},null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})