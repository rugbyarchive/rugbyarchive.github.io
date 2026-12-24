const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs');
(async()=>{
 const root=process.env.SITE_URL,b=await chromium.launch({channel:'msedge'}),out=[];
 const dest=process.env.DATE_TRANSITION_PROOF;
 try{
  for(const width of [320,390,1440]){
   for(const original of ['world','archive']){
    const p=await b.newPage({viewport:{width,height:880},locale:'en-US',isMobile:width<700,hasTouch:width<700,reducedMotion:'reduce'});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.route(/cloudflareinsights|formspree/,r=>r.abort());
    p.setDefaultTimeout(19000);
    await p.goto(root+'rankings.html#source='+original+'&date=2023-10-31&unit='+(original==='archive'?'match':'snapshot'));
    const date=p.locator('#datebox'),open=async()=>{if(!await date.isVisible())await p.locator('#time-travel-toggle').click()};
    const ready=async src=>await p.waitForFunction(src=>window.__TM?.state().source===src&&location.hash.includes('source='+src),src);
    await ready(original);await open();
    const snap=()=>p.evaluate(()=>{
     let d=document.querySelector('#datebox'),msg=document.querySelector('#ranking-date-notice'),a=document.activeElement;
     return {date:d.value, described:d.getAttribute('aria-describedby'),notice:msg.hidden?'':msg.textContent,
       src:window.__TM.state().source,day:window.__TM.state().day,hash:location.hash,focus:a.id||a.dataset.v||a.tagName};
    });
    const start=await snap(), next=original==='archive'?'world':'archive';
    await date.focus();await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowRight');await p.keyboard.press('2');
    const partial=await snap();
    assert.equal(partial.date,'0002-10-31');assert.equal(partial.day,start.day);assert.equal(partial.hash,start.hash);assert.equal(partial.notice,'');
    await p.locator('#f-source [data-v="'+next+'"]').click();await ready(next);
    const switched=await snap();await open();
    await date.focus();await p.keyboard.press('Delete');
    const incomplete=await snap();assert.equal(incomplete.date,'');assert.equal(incomplete.hash,switched.hash);
    const button=p.locator('#previous');
    await button.scrollIntoViewIfNeeded();
    await p.evaluate(()=>{window.received=[];for(let name of ['pointerdown','blur','pointerup','click'])document.addEventListener(name,e=>window.received.push([e.type,e.target.id||e.target.tagName,Math.round(document.getElementById('previous').getBoundingClientRect().top)]),true)});
    await button.click({delay:original==='archive'?250:0});
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const observed=await p.evaluate(()=>window.received);
    const moved=await snap();out.push({width,original,start,partial,switched,incomplete,moved,observed,errors});
    assert.equal(switched.date,start.date);assert.equal(switched.day,start.day);assert.equal(switched.src,next);
    for(const t of [switched,moved]){assert.equal(t.notice,'');assert.equal(t.described,null);assert(t.hash.includes('date='+t.date))}
    assert(moved.day<start.day);assert.equal(moved.focus,'previous');assert.deepEqual(errors,[]);
    // A click on inert content must still report the bad entry.
    await date.fill('');
    await p.locator('#asat-date').click();
    await p.locator('#ranking-date-notice').waitFor({state:'visible'});
    const restored=await snap();
    assert.equal(restored.date,moved.date);assert.equal(restored.hash,moved.hash);
    assert(restored.notice.includes('Choose a date'));
    await date.fill('2019-10-22');
    assert.equal((await snap()).notice,'');
    // Tapping the step control must work without a second tap too.
    if(width<700){
      await date.fill('');
      await p.locator('#next').tap();
      await p.waitForFunction(()=>document.querySelector('#datebox').value>'2019-10-22');
      const tapped=await snap();
      assert.equal(tapped.notice,'');
      out.at(-1).tapDate=tapped.date;
    }
    out.at(-1).recovered=restored.date;
    assert.deepEqual(errors,[]);
    await p.close();
   }
  }
  console.log('PASS switching with incomplete dates',out.length)
 }finally{if(dest)fs.writeFileSync(dest,JSON.stringify(out,null,2));await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

