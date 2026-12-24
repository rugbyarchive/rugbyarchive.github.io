const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const root=process.env.SITE_URL,mode=root.startsWith('https:')?'live':'stage',results=[];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [320,390,520,700,1440])for(const [src,unit] of [['archive','match'],['world','snapshot'],['world','month']]){
   const p=await browser.newPage({viewport:{width,height:820},hasTouch:width<700,isMobile:width<700,reducedMotion:'reduce'});
   p.setDefaultTimeout(20000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.goto(root+'rankings.html#source='+src+'&date=2023-10-31&unit='+unit);
   await p.waitForFunction(src=>window.__TM?.state().source===src,src);
   if(!await p.locator('#datebox').isVisible())await p.locator('#time-travel-toggle').press('Enter');
   await p.addStyleTag({content:'.tmsteps,.tmsteps *{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}'});
   await p.evaluate(async()=>{
    await document.fonts.ready;
    const els=[...document.querySelectorAll('.timebar button,.timebar span,.timebar label, .timebar input[type=date],.timebar select,.timebar summary,.timebar p,.timebar .asat-date')];
    const px=els.map(e=>parseFloat(getComputedStyle(e).fontSize));
    els.forEach((e,i)=>e.style.fontSize=px[i]*2+'px');
   });
   const snap=async()=>{await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));return p.evaluate(()=>{const a=document.activeElement,r=a.getBoundingClientRect();const x=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    return {visible:x===a||a.contains(x),vertical:r.top>=-1&&r.bottom<=innerHeight+1,top:Math.round(r.top+scrollY),date:document.querySelector('#datebox').value,hash:location.hash,id:a.id,ok:r.x>=-1&&r.right<=innerWidth+1&&r.width>0&&a.scrollWidth<=a.clientWidth+1}});};
   const buttons=p.locator('#previous');
   await buttons.focus();
   const first=await snap();
   assert(first.id==='previous');
   await p.keyboard.press('Enter');
   await p.waitForFunction(old=>document.querySelector('#datebox').value!==old,first.date);
   const previous=await snap();assert(previous.date<first.date&&previous.id==='previous');
   await p.keyboard.press('Tab');
   const tab=await snap();assert.equal(tab.id,'step-unit');
   await p.keyboard.press('Tab');
   const next=await snap();assert.equal(next.id,'next');
   await p.keyboard.press('Space');
   await p.waitForFunction(old=>document.querySelector('#datebox').value!==old,previous.date);
   const back=await snap();assert(back.date>previous.date&&back.id==='next');assert.deepEqual(errors,[]);
   assert.equal(await p.locator('#step-unit').inputValue(),unit);
   assert([first,previous,tab,next,back].every(e=>e.visible&&e.vertical&&e.ok));
   if(width<=490)assert(previous.top<tab.top && tab.top<next.top);
   if(process.env.STEP_FOCUS_PROOF&&width===320&&unit==='snapshot')await p.locator('#timeline-steps').screenshot({path:'order-'+mode+'.png'});
   results.push({width,src,unit,first,previous,tab,next,back});
   console.log(width,src,unit,first.date,previous.date,back.date);
   await p.close();
  }
  assert.equal(results.length,15);
  if(process.env.STEP_FOCUS_PROOF)fs.writeFileSync(process.env.STEP_FOCUS_PROOF,JSON.stringify(results,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
