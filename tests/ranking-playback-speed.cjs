const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const root=process.env.SITE_URL,proof=[];
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    for(const width of [390,1440]){
      const p=await browser.newPage({viewport:{width,height:930},isMobile:width<700,hasTouch:width<700});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.setDefaultTimeout(25000);
      await p.route(/cloudflareinsights|formspree/,r=>r.abort());
      for(const [source,unit] of [['archive','match'],['world','snapshot'],['world','month']]){
        await p.goto('about:blank');
        await p.goto(root+'rankings.html#source='+source+'&date=2023-10-31&unit='+unit);
        await p.waitForFunction(([source,unit])=>window.__TM?.state().source===source&&document.querySelector('#step-unit').value===unit,[source,unit]);
        if(!await p.locator('#previous').isVisible())await p.locator('#time-travel-toggle').click();
        const status=p.locator('#step-status'),initial=await status.textContent();
        for(const speed of [1,2,4,10,20]){
          await p.locator('#speed button[data-v="'+speed+'"]').click();
          const pace=speed+'× = '+(5/speed)+' seconds per '+(unit==='snapshot'?'update':'step');
          const text=await status.textContent();
          assert(text.endsWith(pace),text);
          assert.equal(text.split(' · ')[0],initial.split(' · ')[0]);
          assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        }
        await p.locator('#previous').click();
        const stepped=await status.textContent();assert(stepped.includes('20× = 0.25 seconds'));
        const [file]=await Promise.all([p.waitForEvent('download'),p.locator('#export').evaluate(e=>e.click())]);
        const step=fs.readFileSync(await file.path(),'utf8').split(/\r?\n/).find(row=>row.startsWith('Step,'));
        assert(step&&step.includes(stepped),step);
        proof.push({width,source,unit,initial,stepped,step});
      }
      await p.close();assert.deepEqual(errors,[]);
    }
  }finally{await browser.close()}
  if(process.env.PACE_PROOF)fs.writeFileSync(process.env.PACE_PROOF,JSON.stringify(proof,null,2));
  console.log('Rankings speed and export passed');
})().catch(e=>{console.error(e);process.exitCode=1});
