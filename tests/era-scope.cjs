const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 let server,base=process.env.SITE_URL;
 const observations=[],errors=[];
 try {
  if(!base){server=require('node:child_process').fork(path.join(__dirname,'server.cjs'));base=await new Promise(resolve=>server.once('message',resolve));}
  for (const [width,theme,swap] of [[390,'terminal',false],[1440,'light',true],[320,'light',true],[1440,'terminal',false]]){
   const mobile=width<700;
   const p=await b.newPage({viewport:{width,height:850},isMobile:mobile,hasTouch:mobile});
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(23000);
   await p.addInitScript(t=>{if(location.protocol.startsWith('http'))localStorage.setItem('rugby-theme',t)},theme);
   const [a,opp]=swap?['Wales','Barbarians']:['Barbarians','Wales'];
   const ready=()=>p.waitForFunction(()=>!!window.__H2H);
   const csv=async()=>{
    const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#export').click()]);
    return fs.readFileSync(await d.path(),'utf8').split(/\r?\n/).filter(x=>/^(Mode,|Meeting dates,|Non-Tests excluded,|Matches played,|Overall records|Measure,|Rivalry,|2026-06-27,|Archive coverage,)/.test(x));
   };
   const state=async()=>p.evaluate(()=>{
    const box=document.getElementById('era-comparison');
    return {status:document.getElementById('era-status').textContent,hash:location.hash,
     links:[...box.querySelectorAll('a.ghostbtn')].map(l=>[l.textContent,l.href]),
     visible:box.innerText,over:document.documentElement.scrollWidth-innerWidth,events:window.edits};
   });
   const d='2026-06-27';
   const u=new URLSearchParams({a,b:opp,mode:'compare',aFrom:d,aTo:d,bFrom:d,bTo:d,meetFrom:d,meetTo:d});
   await p.goto(base+'head-to-head.html#'+u);await ready();
   const full=await state(),only=await csv();
   assert(only.includes('Matches played,0,0')&&only.includes('Non-Tests excluded,1,1'));
   assert(full.links.length===2&&!full.visible.includes('0/0')&&!full.visible.includes('View these matches (0)'));
   assert.equal(full.status.split('1 non-Test excluded.').length,3);
   const go=async(links,field)=>{
    const [name,href]=links[swap?1:0];assert(name.includes('Barbarians'));
    assert.equal(new URLSearchParams(new URL(href).hash.slice(1)).get('full'),field);
    const q=await b.newPage({viewport:{width,height:850},isMobile:mobile,hasTouch:mobile});
    await q.route(/cloudflareinsights|formspree/,r=>r.abort());
    await q.goto(href);await q.waitForFunction(()=>!!window.__ARCHIVE);
    const result=await q.evaluate(()=>({rows:__ARCHIVE.rowsOut(),filter:__ARCHIVE.state().full}));await q.close();
    assert.deepEqual(result,{rows:['2026-06-27 Barbarians 31-33 Wales'],filter:field});return result;
   };
   const skipped=await go(full.links,'0');
   await p.evaluate(()=>{window.edits=[];const el=document.getElementById('era-status');new MutationObserver(()=>edits.push(el.textContent)).observe(el,{subtree:true,childList:true});});
   await p.uncheck('#testsOnly');const all=await state(),any=await csv();
   assert.deepEqual(all.events,[all.status]);assert(!all.status.includes('excluded')&&any.includes('Matches played,1,1')&&!any.some(x=>x.startsWith('Non-Tests excluded,')));
   const included=await go(all.links,'any');
   await p.reload();await ready();assert.deepEqual(await csv(),any);
   await p.click('[data-mode="meetings"]');const meet=await csv();
   assert(meet.includes('Mode,Meetings')&&meet.some(x=>x.startsWith('2026-06-27,Barbarians,31,33,Wales,'))&&!meet.some(x=>x.includes('Non-Tests excluded')));
   await p.click('[data-mode="compare"]');await p.check('#testsOnly');
   await p.selectOption('#f-b','',{force:true});const one=await csv();
   assert(one.includes('Mode,All opponents')&&one.includes('Meeting dates,All recorded dates')&&!one.some(x=>x.includes('Measure,')));
   await p.selectOption('#f-b',opp,{force:true});assert.deepEqual(await csv(),only);
   const id='SLE-GIN-2023-12-17-001',day='2023-12-18';
   await p.goto(base+'head-to-head.html#'+new URLSearchParams({a:'Sierra Leone',b:'Guinea',mode:'compare',aFrom:day,aTo:day,bFrom:day,bTo:day}));
   await p.waitForFunction(()=>document.querySelector('#aFrom').value==='2023-12-18');
   const none=await state(),empty=await csv();
   assert(!none.links.length&&none.visible.includes('No matches recorded')&&!none.status.includes('excluded'));
   assert.equal(empty.filter(x=>x.includes(id)).length,1);assert(!empty.some(x=>x.startsWith('Non-Tests excluded')));
   assert([none,full,all].every(x=>x.over<=1));
   observations.push({width,theme,a,opp,full,only,skipped,all,any,included,meet,one,none,empty});
   console.log(width,theme,'PASS filtered, included, no record, links, CSV, meetings, opponents and reload');await p.close();
  }
  assert.deepEqual(errors,[]);
 }finally{
  if(process.env.SCOPE77)fs.writeFileSync(process.env.SCOPE77,JSON.stringify({version:b.version(),observations,errors},null,2));
  await b.close();if(server)server.kill();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
