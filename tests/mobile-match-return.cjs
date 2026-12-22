const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.SITE_URL;assert(base);
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try {
 for(const [width,theme]of [[390,'light'],[1280,'terminal'],[320,'terminal'],[1440,'light']]){
 const mob=width<701;
 const p=await b.newPage({viewport:{width,height:785},isMobile:mob,hasTouch:mob});p.setDefaultTimeout(45000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
 await p.route(/cloudflareinsights|formspree/,r=>r.abort());
 let resume,n=0;const gate=new Promise(r=>resume=r);
 await p.route('**/data/match-evidence.js*',async r=>{if(++n===1)return r.abort();await gate;await r.continue()});
 await p.goto(base+'index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!!window.__ARCHIVE);
 await p.evaluate(()=>{location.hash='match=LTU-CHE-2019-11-16-001';});
 const panel=p.locator(mob?'dialog.mobile-match[open]':'.drawer:visible').first();
 await panel.locator('[data-evidence-retry]').press('Enter');
 await panel.locator('.match-evidence [role=status]').filter({hasText:'Loading'}).waitFor({state:'visible'});
 const snap=()=>p.evaluate(()=>{const x=document.activeElement,y=x.getBoundingClientRect(),v=document.querySelector('#tablewrap').getBoundingClientRect();return {tag:x.tagName,row:x.dataset.exp,txt:x.getAttribute('aria-label')||x.innerText.substring(0,42),visible:y.top>=Math.max(0,v.top)-1&&y.bottom<=Math.min(innerHeight,v.bottom)+1,hit:x.contains(document.elementFromPoint(y.x+y.width/2,y.y+y.height/2)),top:Math.round(y.top),hash:location.hash,dlg:!!document.querySelector('dialog[open]'),body:document.body.classList.contains('mobile-modal-open'),overflow:document.documentElement.scrollWidth-innerWidth}});
 if(width===390)await p.getByRole('button',{name:'Back to matches'}).press('Enter');else if(mob)await p.keyboard.press('Escape');else await p.locator('[data-exp][aria-expanded="true"]').first().press('Enter');
 await panel.waitFor({state:'hidden'});const first=await snap();
 resume();await p.waitForFunction(()=>!!window.RUGBY_MATCH_EVIDENCE);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const last=await snap();console.log(JSON.stringify({width,theme,first,last,n,errors}));
 assert.equal(n,2);assert.deepEqual(errors,[]);
 for(const snap of [first,last]){
   assert(snap.row && snap.visible && snap.hit && !snap.dlg && !snap.body && snap.overflow<=1);
   assert.match(snap.txt,/Lithuania versus Switzerland/);
   if(mob)assert(!snap.hash.includes('match='));
 }
 assert.equal(first.row,last.row);
 if(mob){
   const y=await p.evaluate(()=>[scrollY,document.getElementById('tablewrap').scrollTop]);
   await p.keyboard.press('Enter');await panel.waitFor({state:'visible'});
   await p.getByRole('button',{name:'Back to matches'}).tap();
   await panel.waitFor({state:'hidden'});
   const back=await snap();assert(back.hit&&back.visible&&back.row===first.row);
   const z=await p.evaluate(()=>[scrollY,document.getElementById('tablewrap').scrollTop]);
   assert(y.every((v,k)=>Math.abs(v-z[k])<2));
   // Return by keyboard, then tap Export at the bottom of the document.
   // A disappearing hint used to retarget mouseup to a different control.
   await p.locator('.tablebar-right .mobile-group > summary').tap();
   await p.locator('#exp-LTU-CHE-2019-11-16-001').press('Enter');
   await panel.waitFor({state:'visible'});
   await p.keyboard.press('Escape');
   await panel.waitFor({state:'hidden'});
   const download=p.locator('#export');
   await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
   const hint=p.locator('#match-keyboard-help');
   assert((await hint.boundingBox()).height>1);
   await download.scrollIntoViewIfNeeded();
   const beforeTap=await download.boundingBox();
   const [file]=await Promise.all([p.waitForEvent('download'),download.tap()]);
   assert.equal(file.suggestedFilename(),'nucks-rugby-archive-filtered.csv');
   assert.equal(await file.failure(),null);
   assert(Math.abs((await download.boundingBox()).y-beforeTap.y)<2);
   assert.deepEqual(errors,[]);
 }
 await p.close();
 }

 // Returning to a different row height must not strand focus on the page.
 for (const [id,method,filter] of [
   ['VGB-TCA-2026-02-27-001','escape',''],
   ['WAL-RSA-2024-11-23-001','tap',''],
   ['WAL-FJI-2024-11-10-001','tap','team=Wales'],
   ['WAL-AUS-2024-11-17-001','escape','team=Australia']
 ]) {
   const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.goto(base+'index.html#'+(filter ? filter+'&' : '')+'match='+id);
   const dialog=p.locator('dialog.mobile-match[open]');
   await dialog.waitFor();
   await p.setViewportSize({width:844,height:390});
   await p.waitForFunction(id=>document.activeElement.id==='exp-'+id,id);
   // The filtered summary grows even though the layout stays wide.
   await p.setViewportSize({width:740,height:360});
   await p.waitForFunction(id=>{
     const el=document.activeElement,r=el.getBoundingClientRect();
     return el.id==='exp-'+id && el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
       && innerHeight-r.bottom>=35;
   },id);
   await p.setViewportSize({width:360,height:740});
   await dialog.waitFor();
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   if(method==='tap') await dialog.getByRole('button',{name:'Back to matches'}).tap();
   else await p.keyboard.press('Escape');
   await p.waitForFunction(id=>{
     const el=document.activeElement,r=el.getBoundingClientRect();
     return el.id==='exp-'+id && el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   },id);
   assert.equal(new URL(p.url()).hash,filter ? '#'+filter : '');
   await p.keyboard.press('Enter');
   await dialog.waitFor();
   await p.keyboard.press('Escape');
   await p.waitForFunction(id=>document.activeElement.id==='exp-'+id,id);
   await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
