const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const url=process.env.SITE_URL;assert(url);
 const b=await chromium.launch({channel:'msedge',headless:true});
 const rows=[],errors=[],preview=process.env.CHECK_STATS_CSS;
 try{
  for(const t of ['terminal','light']){
   const page=await b.newPage({viewport:{width:320,height:900},isMobile:true,hasTouch:true});
   page.on('pageerror',e=>errors.push(e.message));
   await page.route(/cloudflareinsights|formspree/,r=>r.abort());
   if(preview)await page.route(/\/assets\/styles\.css(\?.*)?$/,r=>r.fulfill({contentType:'text/css',body:fs.readFileSync(preview)}));
   await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),t);
   await page.goto(new URL('index.html',url).href);
   await page.waitForFunction(()=>window.__ARCHIVE?.state()&&!document.querySelector('#hero').hidden);
   for(const w of [320,360,390,430,700,701,820,1024,1440]){
    await page.setViewportSize({width:w,height:900});
    for(const mode of ['default','spacing','large','both']){
     const rule=(mode==='spacing'||mode==='both'?'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}':'')+(mode==='large'||mode==='both'?'body,body *{font-size:max(24px,1rem)!important}':'');
     const style=await page.addStyleTag({content:rule+' *{animation:none!important;transition:none!important}'});
     const r=await page.evaluate(async()=>{
      const el=document.querySelector('.hero-stats');
      const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      await wait();await document.fonts.ready;await wait();
      const box=el.getBoundingClientRect(),items=[...el.children].map(e=>{
       const q=e.getBoundingClientRect(),words=[...e.children].flatMap(node=>{const a=document.createRange();a.selectNodeContents(node);return [...a.getClientRects()]});
       return {label:e.innerText,x:Math.round(q.left),y:Math.round(q.top-box.top),w:Math.round(q.width),h:Math.round(q.height),cut:Math.max(0,e.scrollWidth-e.clientWidth,Math.round(Math.max(...words.map(l=>l.right))-Math.min(innerWidth,q.right,box.right)),Math.round(q.left-Math.min(...words.map(l=>l.left))))}
      });
      return {items,top:Math.round(box.top),height:Math.round(box.height),overflow:document.documentElement.scrollWidth-innerWidth}
     });
     const ax=await page.locator('.hero-stats').ariaSnapshot();
     rows.push({w,t,mode,...r,ax});
     await style.evaluate(e=>e.remove());
    }
   }
   await page.close();
  }
 }finally{
  if(process.env.STATS_PROOF)fs.writeFileSync(process.env.STATS_PROOF,JSON.stringify({rows,errors,version:b.version(),preview:!!preview},null,2));
  await b.close()
 }
 assert.equal(rows.length,72);assert.deepEqual(errors,[]);
 for(const q of rows){
  assert.equal(q.items.length,3);assert(q.overflow<=1);
  assert(q.items.every(p=>p.cut<=1),JSON.stringify(q));
  assert.match(q.ax,/recorded matches.*sides on the record.*years of international rugby/is);
  if(q.w<=700&&q.mode==='default')assert.equal(new Set(q.items.map(p=>p.y)).size,1);
 }
 console.log('PASS 72 home page statistics layouts in both themes')
})().catch(e=>{console.error(e);process.exitCode=1});
