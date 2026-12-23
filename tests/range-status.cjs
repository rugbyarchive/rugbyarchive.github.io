const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('fs');

const cases=[['Northland', 'France', '1994-06-07', '1994-06-08', '1994-06-09', 'meetTo', 'NORTHL-FRA-1994-06-09-001'],
 ['Sierra Leone', 'Guinea', '2023-12-19', '2023-12-18', '2023-12-17', 'meetFrom', 'SLE-GIN-2023-12-17-001']];
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});let server,base=process.env.SITE_URL;
 const observations=[];
 try{
  if(!base){server=require('node:child_process').fork(require('node:path').join(__dirname, 'server.cjs'));base=await new Promise(ok=>server.once('message',ok));}
  for(const [width,theme]of [[390,'terminal'],[1440,'light'],[320,'light'],[1440,'terminal']]){
   const mobile=width<700,p=await b.newPage({viewport:{width,height:880},isMobile:mobile,hasTouch:mobile});
   p.setDefaultTimeout(15000);const errors=[];
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(t=>{if(location.protocol.startsWith('http'))localStorage.setItem('rugby-theme',t)},theme);
   const start=async()=>p.evaluate(()=>{
    window.events75=[];
    window.ob75?.disconnect();
    const obs=window.ob75=new MutationObserver(ms=>{
     for(const el of new Set(ms.map(m=>m.target.nodeType===3?m.target.parentElement:m.target).filter(Boolean).map(e=>e.closest('[role=status],[role=alert]')).filter(Boolean))){
      if(el.getClientRects().length)events75.push(el.textContent.trim().replace(/\s+/g,' '));
     }
    });
    obs.observe(document.body,{childList:true,characterData:true,subtree:true});
   });
   const update=async(k,v)=>{
    await start();const f=p.locator('#'+k);
    await f.fill(v);await f.press('Tab');
    await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
    return p.evaluate(()=>({events:events75,notice:document.querySelector('#comparison-coverage:not([hidden])')?.innerText||'',n:document.querySelector('#meetcount').textContent,copyDisabled:document.querySelector('#copy-view-link').disabled,disabled:document.querySelector('#export').disabled,url:location.hash}));
   };
   const one=(r,re)=>{assert.equal(r.events.length,1,JSON.stringify(r));assert.match(r.events[0],re);};
   for(const [a,o,none,alt,day,key,id]of cases){
    const link=p.locator('#comparison-coverage a');
    const q=new URLSearchParams({a,b:o,meetFrom:none,meetTo:none,testsOnly:'0'});
    await p.goto(base+'head-to-head.html#'+q);
    await p.waitForFunction(()=>!!window.__H2H);
    assert.equal(await p.locator('#meetcount').textContent(),'0');
    const alternate=await update(key,alt);
    assert.equal(alternate.n,'0');assert.match(alternate.notice,/Rothmans|Rugby International/);
    const noticeURL=p.url();
    if(mobile)await link.tap();else{await link.focus();await p.keyboard.press('Enter');}
    await p.waitForURL('**/index.html#match='+id);
    await p.getByText('the date is uncertain, so no weekday is shown',{exact:true}).first().waitFor();
    await p.goBack();await p.waitForURL(noticeURL);await link.waitFor();
    // Focus restoration follows pageshow and browser history restoration.
    await p.waitForFunction(()=>document.activeElement===document.querySelector('#comparison-coverage a'));
    const back=await link.evaluate(e=>e===document.activeElement);
    const direct=await update(key,day);
    assert.equal(direct.n,'1');assert(!direct.notice);
    const bad=await update(key,key==='meetTo'?'1994-06-06':'2023-12-20');
    const valid=await update(key,none);
    const same=await update(key,alt);
    await start();await p.locator('#'+key).dispatchEvent('change');const idle=await p.evaluate(()=>events75);
    const mode=p.locator('button[data-mode=compare]');await mode.click();
    await p.locator('#sameDates').check();
    await p.locator('#aFrom').fill(none);await p.locator('#aTo').fill(none);
    const era=await update(key==='meetTo'?'aTo':'aFrom',alt);
    const eraDay=await update(key==='meetTo'?'aTo':'aFrom',day);
    const result={width,theme,id,alternate,back,direct,bad,valid,same,idle,era,eraDay};
    observations.push(result);
    {
     one(alternate,/Rothmans|Rugby International/);assert(back,'coverage link lost focus');one(direct,/1/);
     one(bad,/From must be on or before To/);assert(bad.disabled);assert(bad.copyDisabled);assert.equal(bad.url,direct.url);assert(!bad.notice);
     one(valid,/0/);assert(!valid.disabled);assert(!valid.copyDisabled);one(same,/Rothmans|Rugby International/);assert.deepEqual(idle,[]);
     one(era,/0 matches.*(?:Rothmans|Rugby International)/);one(eraDay,/1 match\b/);assert(!eraDay.events[0].match(/Rothmans|Rugby International/));
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await p.goto(base+'index.html#'+new URLSearchParams({team:a,opp:o,dateFrom:alt,dateTo:alt,country:'France'}));
    await p.waitForFunction(()=>!!window.__ARCHIVE);
    if(mobile)await p.locator('#filtertoggle').press('Enter');
    const country=p.locator('#f-country');await country.waitFor();await country.focus();await start();
    await p.keyboard.press('Home');await p.waitForFunction(()=>document.querySelector('#livecount').textContent.match(/Rothmans|Rugby International/));
    result.archive=await p.evaluate(()=>({events:events75}));
    one(result.archive,/No matches.*(?:Rothmans|Rugby International)/);
    await p.goto('about:blank');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS',width,theme,'two alternate dates, meeting and era counts, invalid range, back focus and archive status');
   await p.close();
  }
 }finally{
  if(process.env.RESULT75)fs.writeFileSync(process.env.RESULT75,JSON.stringify({version:b.version(),observations},null,2));
  await b.close();if(server)server.kill();
 }
})().catch(e=>{console.error(e);process.exit(1);});
