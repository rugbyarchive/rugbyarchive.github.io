const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const cases=[['Northland', 'France', '1994-06-07', '1994-06-08', '1994-06-09', 'NORTHL-FRA-1994-06-09-001'],
 ['Sierra Leone', 'Guinea', '2023-12-19', '2023-12-18', '2023-12-17', 'SLE-GIN-2023-12-17-001']];
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 const observations=[],errors=[],before=false;
 let server,base=process.env.SITE_URL;
 try{
  if(!base){server=require('node:child_process').fork(path.join(__dirname,'server.cjs'));base=await new Promise(resolve=>server.once('message',resolve));}
  for(const [width,theme,swap] of [[390,'terminal',false],[1440,'light',true],[320,'light',true],[1440,'terminal',false]]){
   const mobile=width<700;
   const p=await b.newPage({viewport:{width,height:870},hasTouch:mobile,isMobile:mobile});
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.addInitScript(t=>{if(location.protocol.startsWith('http'))localStorage.setItem('rugby-theme',t)},theme);
   p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message));
   const read=async()=>p.evaluate(()=>{
    const el=k=>document.getElementById(k), box=el('comparison-coverage');
    return {hash:location.hash,notice:box.hidden?'':box.textContent,focus:document.activeElement.id,
     count:box.hidden?0:box.querySelectorAll('a').length,status:el('era-status').textContent,disabled:el('bFrom').disabled,
     dates:['aFrom','aTo','bFrom','bTo'].map(k=>el(k).value),checked:el('sameDates').checked,overflow:document.documentElement.scrollWidth-innerWidth};
   });
   const download=async()=>{
    const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#export').click()]);
    const lines=fs.readFileSync(await d.path(),'utf8').split(/\r?\n/);
    return {windows:lines.find(x=>x.startsWith('Measure,')),notes:lines.filter(l=>l.startsWith('Archive coverage,'))};
   };
   const set=async(k,v)=>{await p.fill('#'+k,v);await p.press('#'+k,'Tab');};
   for(const [first,second,other,alt,day,id]of cases){
    const [a,opp]=swap?[second,first]:[first,second];
    const u=new URLSearchParams({mode:'compare',a,b:opp,aFrom:day,aTo:day,bFrom:other,bTo:other,testsOnly:'0'});
    await p.goto(base+'head-to-head.html#'+u);await p.waitForFunction(()=>!!window.__H2H);
    const untouched=await read();assert(!untouched.notice);
    await p.evaluate(()=>{window.statusEdits=[];new MutationObserver(()=>statusEdits.push(document.getElementById('era-status').textContent)).observe(document.getElementById('era-status'),{childList:true,subtree:true});});
    const key=alt>other?'bTo':'bFrom';await set(key,alt);
    const split=await read(),edits=await p.evaluate(()=>statusEdits),out=await download();
    const aria=await p.locator('#era-status').ariaSnapshot();
    const desired=[day,day,...[other,alt].sort()];
    assert.deepEqual(split.dates,desired);assert.equal(split.count,1);assert.equal(edits.length,1);assert.equal(out.notes.length,1);
    assert(out.notes[0].includes(id));assert(out.windows.includes(a+' · '+day+' to '+day));
    assert(out.windows.includes(opp+' · '+desired[2]+' to '+desired[3]));
    assert.equal(aria.split(first==='Northland'?'Rothmans':'Rugby International').length,2);
    await p.reload();await p.waitForFunction(()=>!!window.__H2H);const reloaded=await read();
    assert.equal(reloaded.hash,split.hash);assert.deepEqual(reloaded.dates,desired);
    await p.locator('#sameDates').check();const joined=await read();
    assert(joined.disabled&&joined.checked&&!joined.notice);assert.deepEqual(joined.dates,[day,day,day,day]);
    assert(!(await download()).notes.length);
    await p.locator('#sameDates').uncheck();const unlinked=await read();
    await p.locator('#sameDates').check();await p.reload();await p.waitForFunction(()=>!!window.__H2H);
    await p.locator('#sameDates').uncheck();const restored=await read(),restoredOut=await download();
    observations.push({width,theme,a,opp,id,desired,split,edits,out,aria,reloaded,joined,unlinked,restored,restoredOut});
    if(!before){
     assert.deepEqual(unlinked.dates,desired);assert.deepEqual(restored.dates,desired);assert.deepEqual(restoredOut,out);
     assert.equal(unlinked.hash,split.hash);assert.equal(restored.hash,split.hash);
     assert.equal(restored.notice,split.notice);assert.equal(restored.status,split.status);
     assert(split.notice.startsWith(opp+' · ')&&out.notes[0].includes(opp+' · ')&&aria.includes(opp+' · '));
     assert(!joined.hash.includes(alt));assert([split,joined,restored].every(x=>x.overflow<=1));
    }
    await p.goto('about:blank');
   }
   console.log(before?'BEFORE':'PASS',width,theme,'2 split ranges, CSV scope, toggle and reload');await p.close();
  }
  assert.deepEqual(errors,[]);
 }finally{
  if(process.env.WINDOW76)fs.writeFileSync(process.env.WINDOW76,JSON.stringify({version:b.version(),observations,errors},null,2));
  await b.close();if(server)server.kill();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
