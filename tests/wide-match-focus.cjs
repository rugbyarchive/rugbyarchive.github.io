const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const url=process.env.SITE_URL;assert(url);
 const root=process.env.PROBE_DIR,out=[],errors=[],b=await chromium.launch({channel:'msedge',headless:true});
 try{
 for (const patched of root?[false,true]:[false]){
 for(const theme of ['terminal','light']){
  const page=await b.newPage({viewport:{width:1024,height:920}});
  await page.route(/cloudflareinsights|formspree/,r=>r.abort());
  await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('index.html',url).href);
  await page.waitForFunction(()=>window.__ARCHIVE?.state()&&document.querySelector('#tablebody .expbtn'));
  if(patched)await page.evaluate('(function(wrap){'+fs.readFileSync(path.join(root,'focus-handler.js'),'utf8')+'})(document.getElementById("tablewrap"))');
  const view=()=>page.evaluate(()=>{
   const w=document.querySelector('#tablewrap'),r=w.getBoundingClientRect(),a=document.activeElement,e=document.querySelector('#tablebody .expbtn'),x=e.getBoundingClientRect();
   const left=Math.max(r.left+w.clientLeft,0),right=Math.min(left+w.clientWidth,innerWidth);
   const head=document.querySelector('#tablehead').firstElementChild.getBoundingClientRect(),date=document.querySelector('#tablebody .trow.fx').firstElementChild.getBoundingClientRect();
   return {active:a.id,id:e.id,keyboard:e.matches(':focus-visible'),cut:Math.max(0,x.right-right,left-x.left),width:x.width,headerDrift:Math.abs(head.left-date.left),hit:document.elementFromPoint(x.left+x.width/2,x.top+x.height/2)?.closest('button')===e,scroll:w.scrollLeft,overflow:w.scrollWidth-w.clientWidth,top:w.scrollTop,pageX:scrollX,pageY:scrollY,opened:e.getAttribute('aria-expanded')};
  });
  for(const [width,mode]of [...[701,820,927,952,977,990,1000,1006,1010,1016,1024,1030,1037,1038,1040,1120,1440].map(w=>[w,'default']),[820,'spacing'],[1024,'both'],[1440,'both']]){
   await page.setViewportSize({width,height:920});
   const css=(mode==='default'?'':'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}')+(mode==='both'?'body,body *{font-size:max(24px,1rem)!important}':'');
   const style=await page.addStyleTag({content:css+' *{animation:none!important;transition:none!important}'});
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(340);
   await page.locator('#tablewrap').evaluate(w=>{w.scrollTo(0,0);w.focus()});
   await page.waitForTimeout(100);
   const before=await view();
   await page.keyboard.press('Tab');await page.waitForTimeout(290);
   const first=await view();
   const q={theme,width,mode,patched,before,first};out.push(q);
   if([1024,1440].includes(width)){
    if(root&&width===1024&&theme==='terminal'&&mode==='default')await page.screenshot({path:path.join(root,patched?'wide-proposal.png':'wide-live.png')});
    await page.keyboard.press('Enter');await page.locator('#tablebody .drawer').first().waitFor({timeout:6000});
    q.open=await view();
    await page.keyboard.press('Enter');await page.locator('#tablebody .drawer').first().waitFor({state:'hidden',timeout:6000});
    await page.waitForTimeout(150);q.returned=await view();
    await page.keyboard.press('Tab');await page.waitForTimeout(80);
    await page.keyboard.press('Shift+Tab');await page.waitForTimeout(130);q.reverse=await view();
   }
   await style.evaluate(s=>s.remove());
  }
  await page.close();
 }
 }
 }finally{
  if(root||process.env.WIDE_FOCUS)fs.writeFileSync(process.env.WIDE_FOCUS||path.join(root,'wide-focus.json'),JSON.stringify({out,errors,version:b.version()},null,2));
  await b.close();
 }
 assert.deepEqual(errors,[]);
 for(const variant of root?[false,true]:[false]){
  const tests=out.filter(q=>q.patched===variant);
  const cuts=tests.filter(q=>q.first.cut>1);
  console.log(variant?'proposed':'deployed',tests.length,'incomplete focus targets',cuts.map(q=>q.theme+' '+q.width+' '+q.mode+' '+q.first.cut));
  assert.equal(tests.length,40);
  if(!root||variant){
   for(const t of tests){
    for(const q of [t.first,t.returned,t.reverse].filter(Boolean)){
     assert(q.id===q.active&&q.keyboard&&q.hit&&q.cut<=1&&q.headerDrift<=1&&q.pageX===0,JSON.stringify(t));
    }
    if(t.open)assert(t.open.opened==='true'&&t.returned.opened==='false');
   }
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1});
