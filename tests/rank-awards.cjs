// The list provides archive context in both modes. It must not change ratings or imply play.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try {
 for(const [width,theme]of [[390,'terminal'],[1440,'light'],[320,'light'],[800,'terminal'],[390,'light'],[1440,'terminal']]){
  const errors=[],snapshots=[];
  const p=await browser.newPage({viewport:{width,height:880},isMobile:width<701,hasTouch:width<701});
  await p.route(/cloudflareinsights|formspree/,r=>r.abort());
  p.on('pageerror',e=>errors.push(e.message));p.on('request',req=>{if(req.url().includes('rankings-official.js'))snapshots.push(req.url());});
  await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
  const base=new URL('rankings.html',process.env.SITE_URL).href;
  await p.goto(base+'#source=archive&date=2023-04-22');
  await p.waitForFunction(()=>!!window.__TM&&document.getElementById('k-recent').textContent.includes('Czechia'));
  const panel=p.locator('#k-recent');
  const reveal=async()=>{
    const summary=panel.locator('xpath=ancestor::details[not(@open)][1]/summary');
    if(await summary.count())await summary.click();
    await panel.waitFor({state:'visible'});
  };
  await reveal();
  assert((await panel.innerText()).includes('Awarded without play'));
  assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
  const rows=await p.evaluate(()=>{
   const d=window.RUGBY_RANKINGS,all=d.awarded_results,results=[];
   const byDay=new Map();
   for(const i of all){const day=d.matches[i][0];byDay.set(day,(byDay.get(day)||0)+1);}
   const iso=n=>new Date(Date.parse(d.epoch+'T00:00:00Z')+86400000*n).toISOString().slice(0,10);
   for(const [day,expected] of [...byDay,['1963-08-15',0],['1993-11-06',0],['2015-05-23',0],['1871-01-01',0]]){
    const date=typeof day==='string'?day:iso(day);
    __TM.set({date,source:'archive'});
    const list=document.getElementById('k-recent');
    const items=[...list.querySelectorAll('li')].map(x=>x.textContent);
    results.push({date,expected,items,marked:items.filter(x=>x.includes('Awarded without play')).length,overflow:document.documentElement.scrollWidth-innerWidth});
   }
   return results;
  });
  assert(rows.reduce((n,r)=>n+r.expected,0)>=15);
  for(const r of rows){
    assert.equal(r.marked,r.expected,JSON.stringify(r));assert(r.overflow<=1,JSON.stringify(r));
    if(r.date==='2023-04-22')assert(r.items.some(t=>t.includes('Czechia 28–0 Luxembourg · Awarded without play')));
    if(r.date==='1963-08-15'||r.date==='1993-11-06')assert(r.items.some(t=>t.includes('28–0')),JSON.stringify(r));
  }
  assert.equal(snapshots.length,0);
  await p.goto(base+'#source=world&date=2023-04-24');
  await p.waitForFunction(()=>document.getElementById('recent-label').textContent.includes('update window')&&document.getElementById('k-recent').textContent.includes('Luxembourg'));
  await reveal();
  const text=await panel.innerText();
  assert(text.includes('Czechia 28–0 Luxembourg · Awarded without play'),text);
  assert.equal((text.match(/Awarded without play/g)||[]).length,1);
  assert(snapshots.length>0);
  await p.evaluate(()=>{document.documentElement.style.fontSize='200%';window.dispatchEvent(new Event('resize'));});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.getElementById('k-recent').scrollWidth<=document.getElementById('k-recent').clientWidth+1));
  assert.deepEqual(errors,[]);
  console.log('PASS ranking awards and controls',width,theme,rows.reduce((n,r)=>n+r.expected,0));
  await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
