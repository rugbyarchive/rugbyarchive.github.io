const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
for(const width of [320,390,1440]) for(const theme of ['terminal','light']) for(const file of ['index.html','rankings.html','scoring.html','head-to-head.html#a=France&b=New%20Zealand']){
 const p=await b.newPage({viewport:{width,height:900}});await p.route(/cloudflareinsights|formspree/,r=>r.abort());
 await p.goto(process.env.SITE_URL+file);await p.waitForFunction(()=>window.__ARCHIVE||window.__TM||document.querySelector('.trow,.mobile-meeting'));
 await p.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);
 if(file==='index.html'&&width<701)await p.locator('#filtertoggle').click();
 await p.addStyleTag({content:'*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important} p{margin-bottom:2em!important}'});
 const selector=file==='index.html'?'#export,#f-wc button':file==='rankings.html'?'#f-source button':'.tablehead > div';
 const clipped=await p.locator(selector).evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().height).filter(e=>e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2).map(e=>({text:e.textContent.trim(),width:e.clientWidth,scroll:e.scrollWidth,height:e.clientHeight,scrollHeight:e.scrollHeight})));
 assert.deepEqual(clipped,[],JSON.stringify({width,theme,file,clipped}));
 if(file==='rankings.html'){
  await p.locator('#f-source [data-v="world"]').click();await p.waitForFunction(()=>__TM.state().source==='world');
 }
 await p.close();
}
console.log('PASS control spacing: export, World Cup, ranking-source controls and scoring/rivalry headers retain full text at320/390/1440 with text-spacing overrides in both themes');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
