const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
const root=process.env.SITE_URL,mode=process.env.SIZE_PHASE,proof=[];
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
 for(const width of [320,390,1440]){
  const p=await b.newPage({viewport:{width,height:980},isMobile:width<700,hasTouch:width<700,reducedMotion:'no-preference'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/cloudflareinsights|formspree/,r=>r.abort());
  for (const src of ['world','archive']){
   await p.goto('about:blank');await p.goto(root+'rankings.html#source='+src+'&date=2023-09-23&unit='+(src==='world'?'snapshot':'match'));
   await p.waitForFunction(s=>window.__TM?.state().source===s,src);
   if(!await p.locator('#datebox').isVisible())await p.locator('#time-travel-toggle').click();
   for(const theme of ['terminal','light']){
    await p.locator('#themeswitch [data-theme="'+theme+'"]').evaluate(e=>e.click());
    await p.evaluate(()=>document.fonts.ready);
    for(const reducedMotion of ['no-preference','reduce']){
     await p.emulateMedia({reducedMotion});
     await p.waitForFunction(r=>document.querySelector('#play').disabled===(r==='reduce'),reducedMotion);
     for(const size of [1,2]){
      let result=await p.evaluate(s=>{
       const els=[...document.querySelectorAll('.timebar button, .timebar summary, .timebar span, .timebar .asat-date, .timebar select, .timebar label, .timebar input[type=date], .timebar p')];
       els.forEach(e=>e.style.removeProperty('font-size'));
       const vals=els.map(e=>parseFloat(getComputedStyle(e).fontSize));
       if(s===2)els.forEach((e,j)=>e.style.fontSize=2*vals[j]+'px');
       const nodes=[...els,...document.querySelectorAll('#f-source,#speed,.timebar-top,.asat,#timecontrols,#timeline-steps,.timebar')].filter(e=>e.getClientRects().length&&!e.classList.contains('vh'));
       const bad=[];
       for(const e of nodes){
        const r=e.getBoundingClientRect();
        if(r.left<-1||r.right>innerWidth+1||e.clientWidth&&e.scrollWidth>e.clientWidth+1||e.clientHeight&&e.scrollHeight>e.clientHeight+1)bad.push([e.id||e.className||e.textContent.trim().slice(0,13),Math.round(r.x),Math.round(r.width),e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight]);
       }
       return {bad,horizontal:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)>innerWidth+1,unit:document.querySelector('#step-unit').selectedOptions[0].text};
      },size);
      proof.push({width,src,theme,reducedMotion,size,...result});
      if(mode&&size===2&&src==='world'&&theme==='terminal'&&reducedMotion==='no-preference')await p.locator('.timebar').screenshot({path:mode+'-large-'+width+'.png'});
     }
    }
   }
  }
  assert.deepEqual(errors,[]);await p.close();
 }
 }finally{await b.close()}
 if(mode)fs.writeFileSync(mode+'-sizes.json',JSON.stringify(proof,null,2));
 assert.equal(proof.length,48);
 assert.deepEqual(proof.filter(t=>t.bad.length||t.horizontal),[]);
 console.log('Rankings controls fit at both text sizes in all 48 states.');
})().catch(e=>{console.error(e);process.exitCode=1});

