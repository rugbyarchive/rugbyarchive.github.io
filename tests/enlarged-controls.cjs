const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
for(const width of [320,390,1440]) for(const theme of ['terminal','light']) for(const file of ['index.html','rankings.html','scoring.html','head-to-head.html#a=France&b=New%20Zealand']){
 const p=await b.newPage({viewport:{width,height:900}});await p.route(/cloudflareinsights|formspree/,r=>r.abort());
 await p.goto(process.env.SITE_URL+file);await p.waitForFunction(()=>window.__ARCHIVE||window.__TM||document.querySelector('.trow,.mobile-meeting'));
 await p.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);
 if(file==='index.html'&&width<701)await p.locator('#filtertoggle').click();
 await p.evaluate(()=>{const sizes=Array.from(document.querySelectorAll('body *')).map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]);for(const [e,size] of sizes)e.style.setProperty('font-size',(size*2)+'px','important');});
 const clipped=await p.locator('button,summary').evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().height&&getComputedStyle(e).visibility!=='hidden').filter(e=>e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2).map(e=>({text:e.textContent.trim(),width:e.clientWidth,scroll:e.scrollWidth,height:e.clientHeight,scrollHeight:e.scrollHeight})));
 assert.deepEqual(clipped,[],JSON.stringify({width,theme,file,clipped}));
 if(file==='index.html'&&width<701){await p.locator('.mobile-primary').click();assert.equal(await p.locator('dialog[open]').count(),0);}
 if(file==='rankings.html'&&width<701){await p.locator('#time-travel-toggle').click();assert.equal(await p.locator('#time-travel-toggle').getAttribute('aria-expanded'),'true');}
 if(file==='scoring.html'&&width<701){await p.locator('.sctable > .ghostbtn').click();assert.equal(await p.locator('.sctable > .ghostbtn').getAttribute('aria-expanded'),'true');}
 await p.close();
}
console.log('PASS enlarged controls: doubled computed fonts retain complete visible button/summary labels on four tools at320/390/1440 in both themes; results, playback disclosure and full scoring table remain operable');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
