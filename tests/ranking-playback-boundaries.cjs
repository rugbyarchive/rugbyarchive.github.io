const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=process.env.SITE_URL,proof=[];
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [320,390,1440]){
   const p=await b.newPage({viewport:{width,height:930},isMobile:width<700,hasTouch:width<700,reducedMotion:'no-preference'});
   p.setDefaultTimeout(26000);const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,req=>req.abort());
   const c=await p.context().newCDPSession(p);
   await c.send('Accessibility.enable');
   for(const source of ['world','archive']){
    await p.goto('about:blank');await p.goto(root+'rankings.html#source='+source+'&date=2023-10-31&unit='+(source==='world'?'snapshot':'day'));
    await p.waitForFunction(s=>window.__TM?.state().source===s,source);
    const play=p.locator('#play');
    if(!await play.isVisible())await p.locator('#time-travel-toggle').click();
    const tree=await c.send('DOM.getDocument'),{nodeId}=await c.send('DOM.querySelector',{nodeId:tree.root.nodeId,selector:'#play'});
    async function observe(){
      const node=(await c.send('Accessibility.getPartialAXTree',{nodeId})).nodes[0];
      const status=await p.evaluate(()=>({date:document.querySelector('#datebox').value,pressed:document.querySelector('#play').getAttribute('aria-pressed'),label:document.querySelector('#play').textContent.trim(),focus:document.activeElement.id}));
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      return {...status,name:node.name.value,description:node.description?.value||'',disabled:await play.isDisabled()};
    }
    const normal=await observe();assert.equal(normal.name,'Play');assert.equal(normal.description,'');
    await p.locator('#today').click();
    const end=await observe();
    const first=source==='world'?'2003-10-06':'1871-03-27';
    assert.equal(end.name,'Replay from '+(source==='world'?'6 Oct 2003':'27 Mar 1871'));
    assert(end.label.includes('Replay')&&!end.disabled&&!end.description);
    assert(await p.locator('#next').isDisabled());
    await play.focus();await p.keyboard.press('Enter');
    const playing=await observe();
    assert.equal(playing.name,'Pause');assert.equal(playing.date,first);assert.equal(playing.description,'');
    assert.equal(playing.pressed,'true');assert.equal(playing.focus,'play');
    assert(await p.locator('#previous').isDisabled());
    await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(()=>document.querySelector('#play').disabled);
    const reduced=await observe();
    assert(reduced.disabled&&reduced.description.includes('Reduced motion is enabled'));
    assert.equal(reduced.focus,'step-unit');assert.equal(reduced.pressed,'false');
    assert(await p.locator('#motion-note').isVisible());
    await p.locator('#next').click();assert((await observe()).date>first);
    await p.locator('#today').click();assert(await play.isDisabled());
    await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForFunction(()=>!document.querySelector('#play').disabled);
    const reset=await observe();assert.equal(reset.name,end.name);assert(!reset.description&&!reset.disabled);
    assert(!(await p.locator('#motion-note').isVisible()));
    await p.locator('#previous').click();assert.equal((await observe()).name,'Play');
    await p.locator('#next').click();assert.equal((await observe()).name,end.name);
    proof.push({width,source,normal,end,playing,reduced,reset});
   }
   assert.deepEqual(errors,[]);await p.close();
  }
 }finally{await b.close()}
 if(process.env.BOUNDARY_PROOF)fs.writeFileSync(process.env.BOUNDARY_PROOF,JSON.stringify(proof,null,2));
 console.log('Play, Pause, Replay, focus and motion descriptions passed in both rankings at three widths.');
})().catch(e=>{console.error(e);process.exitCode=1});
