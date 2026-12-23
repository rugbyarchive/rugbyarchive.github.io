const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=process.env.SITE_URL,proof=[];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:930},isMobile:width<700,hasTouch:width<700});
  p.setDefaultTimeout(17000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route(/cloudflareinsights|formspree/,r=>r.abort());
  const result={width,errors};proof.push(result);
  const ready=async(source,date)=>{
   await p.waitForFunction(([s,d])=>window.__TM?.state().source===s && document.querySelector('#datebox').value===d,[source,date]);
   const summary=p.locator('#tmcontext:not([open]) > summary');
   if(await summary.count())await summary.click();
  };
  const snap=async()=> {
   const value=await p.evaluate(()=>{
    const r=document.getElementById('k-recent');
    const rows=Array.from(r.querySelectorAll('li:not(.dnote)'),e=>e.textContent.trim());
    return {label:document.getElementById('recent-label').textContent.trim(),rows,text:r.innerText,
     links:Array.from(r.querySelectorAll('a'),x=>x.getAttribute('href')),
     state:location.hash,overflow:r.scrollWidth>r.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1,
     table:JSON.stringify(__TM.view().map(r=>[r.rank,r.name,r.rating]))}
   });
   value.table=crypto.createHash('sha256').update(value.table).digest('hex');
   assert.equal(value.overflow,false);
   return value;
  };
  const visit=async(date)=>{
   await p.goto(root+'rankings.html#source=world&date='+date+'&unit=snapshot');
   await ready('world',date);
   return await snap();
  };
  result.mixed=await visit('2026-08-31');
  await p.locator('#f-source [data-v="archive"]').click();
  await ready('archive','2026-08-31');result.archive=await snap();
  await p.locator('#f-source [data-v="world"]').click();
  await ready('world','2026-08-31');result.returned=await snap();
  result.first=await visit('2003-10-06');
  result.empty=await visit('2014-12-15');
  result.review=await visit('2024-02-05');
  result.awarded=await visit('2023-04-24');
  console.log(width,result.mixed.rows,result.first.label,result.empty.label,result.review.links,result.archive.rows.length);
  assert.deepEqual(result.mixed.rows,result.returned.rows);assert.equal(result.mixed.table,result.returned.table);
  assert.equal(result.archive.rows.length,2);assert(!/Argentina XV|The Classics/.test(result.archive.text));
  assert.equal(result.review.links[0],'index.html#match=SLE-GIN-2023-12-17-001');
  assert(result.review.text.includes('Date uncertain'));assert(result.awarded.text.includes('Awarded without play'));
  assert.deepEqual(errors,[]);
  {
   assert.equal(result.mixed.rows.length,5);
   assert.deepEqual(result.mixed.rows.filter(x=>x.includes('Outside archive ratings')).map(x=>x.split(' · ')[0]),
     ['25 Aug 2026 Lions 35–41 New Zealand','29 Aug 2026 Argentina XV 58–11 Paraguay','29 Aug 2026 Brazil 35–62 The Classics New Zealand']);
   assert.match(result.mixed.label,/25 Aug 2026.*31 Aug 2026/);
   assert.match(result.first.text,/first saved table/i);assert.match(result.empty.text,/no archive matches/i);
   assert.match(result.empty.label,/2 Dec 2014.*15 Dec 2014/);
  }
  await p.close();
 }
 }finally{if(process.env.WINDOW_PROOF)fs.writeFileSync(process.env.WINDOW_PROOF,JSON.stringify(proof,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

