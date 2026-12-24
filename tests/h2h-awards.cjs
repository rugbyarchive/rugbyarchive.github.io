const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),path=require('path');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const evidence=[];
 try{
 for(const [width,theme] of [[390,'terminal'],[1440,'light'],[320,'light'],[800,'terminal'],[1440,'terminal'],[390,'light']]){
 const page=await browser.newPage({viewport:{width,height:880},isMobile:width<701,hasTouch:width<701});
 page.setDefaultTimeout(20000);
 const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.route(/formspree|cloudflareinsights/,r=>r.abort());
 await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
 assert(process.env.SITE_URL);
 await page.goto(new URL('head-to-head.html#a=Czechia&b=Luxembourg&meetFrom=2023-04-22&meetTo=2023-04-22', process.env.SITE_URL).href);
 await page.waitForFunction(()=>!!window.__H2H);assert.deepEqual(errs,[]);
 const cases=await page.evaluate(()=>{
  const d=RUGBY_DATA,f=k=>d.fields.indexOf(k);
  return d.rows.map(r=>({id:r[f('match_id')],date:r[f('date')],a:d.lookups.teams[r[f('home')]],b:d.lookups.teams[r[f('away')]],award:/Awarded\/(Forfeit|Walkover)/.test(d.lookups.match_type[r[f('match_type')]]||'')})).filter(o=>o.award||['URY-BRA-1963-08-15-001','CZE-ISR-1993-11-06-001','HKG-JPN-2015-05-23-001'].includes(o.id));
 });assert.equal(cases.filter(x=>!x.award).length,3);assert(cases.filter(x=>x.award).length>=15);
 async function download(){
  let btn=page.locator('#export');await btn.evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});
  const [dl]=await Promise.all([page.waitForEvent('download'),btn.click()]);
  return fs.readFileSync(await dl.path(),'utf8');
 }
 const row={width,theme,cases:0,downloads:0,errors:errs,examples:[]};
 for(const x of cases)for(const basis of ['played','restated']){
  const snapshot=await page.evaluate(async({x,basis})=>{
   const q=selector=>document.querySelector(selector);
   const count=__H2H.set({a:basis==='played'?x.a:x.b,b:basis==='played'?x.b:x.a,basis,era:1992,meetFrom:x.date,meetTo:x.date});
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const visible=q('#meetbody').innerText;
   return {count,visible,sidebar:q('#split-venue').innerText,notice:q('#comparison-awards').innerText,chart:q('.mobile-chart-readout')?.innerText||'',stats:__H2H.stats(),width:document.documentElement.scrollWidth-innerWidth,summary:q('#m-unit').innerText,basis:q('#f-basis [data-v="played"]').textContent};
  },{x,basis});
  const msg=JSON.stringify({x,basis,snapshot,width});
  assert.equal(snapshot.count,1,msg);assert.equal(snapshot.summary,x.award?'result':'meeting',msg);
  assert.equal(snapshot.visible.includes('Awarded'),x.award,msg);assert.equal(snapshot.notice.includes('awarded without play'),x.award,msg);assert.equal(snapshot.sidebar.includes('Awarded without play'),x.award,msg);
  if(width<700)assert.equal(snapshot.chart.includes('Awarded without play'),x.award,msg);
  assert.equal(snapshot.basis,x.award?'As recorded':'As played',msg);
  assert(snapshot.width<=1,msg);assert.equal(snapshot.stats.played,1,msg);
  if(['CZE-LUX-2023-04-22-001','URY-BRA-1963-08-15-001','KOR-LKA-2026-06-13-001'].includes(x.id)){
    const csv=await download();row.downloads++;
    assert(csv.includes(x.id));assert.equal(csv.includes('Awarded without play'),x.award,msg);if(x.award)assert(!csv.includes('as played'),csv);
    row.examples.push({id:x.id,basis,snapshot,csv});
  }
  row.cases++;
 }
 const mixed=await page.evaluate(()=>{
  const count=__H2H.set({a:'Belgium',b:'Ukraine',basis:'played',meetFrom:'',meetTo:''});
  return {count,notice:document.getElementById('comparison-awards').innerText,stats:__H2H.stats(),venues:document.getElementById('split-venue').innerText};
 });
 assert(mixed.count>1&&mixed.notice.includes('1 result awarded')&&mixed.venues.includes('Awarded'),JSON.stringify(mixed));row.mixed=mixed;
 const csv=await download();row.downloads++;assert.equal((csv.match(/Awarded without play/g)||[]).length,1);
 
 // Two profiles can contain the same award. A separate search can hide all awards while exporting all opponents.
 const era=await page.evaluate(()=>{
   __H2H.set({a:'Czechia',b:'Luxembourg',mode:'compare',testsOnly:false,aFrom:'2023-04-22',aTo:'2023-04-22',bFrom:'2023-04-22',bTo:'2023-04-22'});
   return {notice:document.querySelector('#comparison-awards').innerText,text:document.querySelector('#era-comparison').innerText};
 });
 assert(era.notice.includes('1 result awarded') && era.text.includes('scores as recorded'),JSON.stringify(era));
 const eraCsv=await download();row.downloads++;
 assert.equal((eraCsv.match(/Awarded without play/g)||[]).length,1);
 assert(eraCsv.includes('CZE-LUX-2023-04-22-001'));
 const single=await page.evaluate(()=>{
   __H2H.set({a:'Luxembourg',b:'',mode:'meetings',find:'Belgium',meetFrom:'',meetTo:''});
   return document.querySelector('#comparison-awards').hidden;
 });
 assert(single);
 const all=await download();row.downloads++;
 for(const id of ['CZE-LUX-2023-04-22-001','LUX-MDA-2023-04-14-001','LUX-LVA-2026-04-18-001'])assert(all.includes(id),id);
 assert.deepEqual(errs,[]);evidence.push(row);console.log('PASS award cases and CSV checks',width,theme,row.cases,row.downloads);
 await page.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
