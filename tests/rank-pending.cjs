const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 let base=process.env.SITE_URL,server;
 const results=[];
 try{
  if (!base) {
    server=require('node:child_process').fork(require.resolve('./server.cjs'));
    base=await new Promise(resolve=>server.once('message',resolve));
  }
  for(const width of [390,1440]){
   const p=await browser.newPage({viewport:{width,height:865},isMobile:width<700,hasTouch:width<700});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(18000);
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.addInitScript(()=>{if(location.protocol.startsWith('http'))Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>{window.copied=s}}})});
   let signal,unblock;
   const reached=new Promise(resolve=>signal=resolve), gate=new Promise(resolve=>unblock=resolve);
   await p.route('**/data/rankings-official.js*',async r=>{signal();await gate;await r.continue();});
   const source=s=>p.locator('#f-source [data-v='+s+']').evaluate(el=>el.click());
   const snapshot=async()=>{
    await p.locator('#copy-view-link').evaluate(el=>el.click());
    const v=await p.evaluate(()=>({hash:location.hash,copy:window.copied,term:__TM.state().find,teams:__TM.view().map(r=>r.name),table:__TM.state().source,date:document.querySelector('#datebox').value}));
    const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#export').evaluate(el=>el.click())]);
    v.csv=fs.readFileSync(await dl.path(),'utf8').replaceAll('"','').match(/Team search,[^\r\n]+/)[0];
    return v;
   };
   await p.goto(base+'rankings.html#source=archive&date=2023-10-30&find=France');
   await p.waitForFunction(()=>window.__TM&&__TM.state().source==='archive');
   const before=await snapshot();await source('world');await new Promise((ok,fail)=>{
     const timer=setTimeout(()=>fail(Error('Official snapshot request did not start')),18000);
     reached.then(()=>{clearTimeout(timer);ok()});
   });
   await p.locator('#f-find').evaluate(el=>{el.value='Japan';el.dispatchEvent(new Event('input',{bubbles:true}));});
   const loading=await snapshot();unblock();await p.waitForFunction(()=>window.__TM.state().source==='world');
   const loaded=await snapshot();await p.goBack();await p.waitForFunction(()=>window.__TM.state().source==='archive');
   const back=await snapshot();
   results.push({width,before,loading,loaded,back,errors});
   for (const [view,team,table] of [[before,'France','archive'],[loading,'Japan','archive'],[loaded,'Japan','world'],[back,'Japan','archive']]) {
     assert.equal(view.term,team);
     assert.deepEqual(view.teams,[team]);
     assert.equal(view.csv,'Team search,'+team);
     assert.equal(view.table,table);
     assert.equal(view.date,'2023-10-30');
     assert.equal(new URL(view.copy).hash,view.hash);
     const params=new URLSearchParams(view.hash.slice(1));
     assert.equal(params.get('find'),team);
     assert.equal(params.get('source'),table);
     assert.equal(params.get('date'),view.date);
   }
   assert.deepEqual(loading,back);
   await p.goto(loading.copy);await p.waitForFunction(()=>!!window.__TM);
   assert.deepEqual(await snapshot(),loading);
   assert.deepEqual(errors,[]);await p.close();
   console.log(width,...[before,loading,loaded,back].map(v=>[v.term,v.csv,new URL(v.copy).search||new URLSearchParams(new URL(v.copy).hash.slice(1)).get('find')]));
  }
 }finally{await browser.close();if(server)server.kill();if(process.env.RUGBY_DELAY_PROOF)fs.writeFileSync(process.env.RUGBY_DELAY_PROOF,JSON.stringify(results,null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
