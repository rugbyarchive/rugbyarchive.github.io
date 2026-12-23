const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=process.env.SITE_URL, baseline=!!process.env.COLLECT_DATE_BASELINE;
const ids=['SLE-GIN-2023-12-17-001', 'TTO-BMU-1993-05-15-001', 'BMU-GUY-1994-05-15-001', 'BMU-MTQ-1994-05-16-001', 'BMU-TTO-1994-05-17-001', 'BHS-BMU-1996-11-01-001', 'TTO-BMU-1996-11-02-001', 'THA-CEY-1970-01-10-001', 'SOUTH-RSA-1980-10-26-001', 'NORTHL-FRA-1994-06-09-001', 'NHRB-FRA-1994-06-12-001'];
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 const results=[];
 try{
 for(const [width,theme]of [[390,'terminal'],[1440,'light']]){
 const page=await b.newPage({viewport:{width,height:890},isMobile:width<700,hasTouch:width<700});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
 await page.route(/cloudflareinsights|formspree/,r=>r.abort());
 const csv=async()=>{
  const [raw]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>document.getElementById('export').click())]);
  return fs.readFileSync(await raw.path(),'utf8').split(/\r?\n/);
 };
 const snapshot={width,theme,filters:[],tests:[]};
 const expected=baseline?'FALSE':'TRUE';
 for(const [team,opp]of [['Bahamas','Bermuda'],['Bermuda','Bahamas']]){
  const hit=new URL('index.html#dateFrom=1996-11-01&dateTo=1996-11-01&team='+team+'&opp='+opp,source).href;
  await page.goto(hit);await page.waitForFunction(()=>window.__ARCHIVE&&__ARCHIVE.stats().played===1);
  const checks=await page.evaluate(()=>{
   const mark=document.querySelectorAll('#tablebody .date-uncertain').length;
   const overflow=document.documentElement.scrollWidth-innerWidth;
   const visible=!document.getElementById('selection-coverage').hidden;
   return {mark,overflow,visible};
  });
  assert(!checks.visible&&checks.overflow<=1);assert.equal(checks.mark,Number(!baseline));
  const raw=await csv(),line=raw.find(x=>x.startsWith('1996-11-01,')&&x.includes('BHS-BMU-1996-11-01-001'));
  assert(line&&line.endsWith(','+expected+',BHS-BMU-1996-11-01-001'),line);
  assert.equal(line.split(',')[1],baseline?'Friday':'');
  assert(line.includes('Date under review'));
  const state=await page.evaluate(()=>{
   const scope={dateFrom:'1996-11-01',dateTo:'1996-11-01'};
   const filters={weekday:__ARCHIVE.setFilters({dows:[5]}).count};
   filters.noWeekday=__ARCHIVE.setFilters({dows:[]}).count;
   filters.otherDay=__ARCHIVE.setFilters({dateFrom:'1996-10-29',dateTo:'1996-10-29'}).count;
   filters.competition=__ARCHIVE.setFilters({...scope,comp:'1924 Summer Olympics'}).count;
   filters.clear=__ARCHIVE.setFilters({comp:''}).count;
   return filters;
  });
  assert.deepEqual(state,{weekday:Number(baseline),noWeekday:1,otherDay:0,competition:0,clear:1});
  snapshot.filters.push({team,line,checks,state});
 }
 const all=await page.evaluate(wanted=>{
  __ARCHIVE.reset();
  const n=__ARCHIVE.setFilters({yearFrom:1970,yearTo:2023}).count;
  const d=RUGBY_DATA,ix=Object.fromEntries(d.fields.map((k,i)=>[k,i]));
  const rows=d.rows.filter(r=>wanted.includes(r[ix.match_id]));
  return {n,rows:rows.map(r=>[r[ix.match_id],r[ix.date_guessed]])};
 },ids);
 assert.equal(all.rows.length,11);assert(all.rows.every(x=>x[1]===0));
 const rows=await csv();
 const flags=ids.map(id=>rows.find(x=>x.endsWith(','+id)));
 assert(flags.every((v,i)=>v&&v.endsWith(','+expected+','+ids[i])),JSON.stringify(flags));
 assert(rows.some(x=>x.endsWith(',FALSE,SCO-ENG-1991-10-26-001')));
 snapshot.tests=flags;
 await page.goto(new URL('head-to-head.html#a=Bahamas&b=Bermuda&meetFrom=1996-11-01&meetTo=1996-11-01',source).href);
 await page.locator('#meetbody .date').first().waitFor();
 const head=await csv();
 const hh=head.find(x=>x.endsWith(',BHS-BMU-1996-11-01-001'));
 assert(hh&&hh.endsWith(','+expected+',BHS-BMU-1996-11-01-001'),JSON.stringify(head.slice(-4)));
 snapshot.h2h=hh;
 assert.equal(await page.locator('#meetbody .date-uncertain').count(),Number(!baseline));
 if(!baseline) {
  const suffix=',Record review,Date uncertain,Match ID';
  assert(head.some(x=>x.endsWith(suffix)));
  assert(hh.endsWith(',Date under review,TRUE,BHS-BMU-1996-11-01-001'));
  await page.goto(new URL('head-to-head.html#a=Bermuda&b=Bahamas',source).href);
  await page.waitForFunction(()=>!!window.__H2H);
  const reversed=await csv();
  assert(reversed.some(x=>x.endsWith(',Date under review,TRUE,BHS-BMU-1996-11-01-001')));
  assert(reversed.some(x=>x.endsWith(',,FALSE,BHS-BMU-1997-03-22-001')));
  await page.goto(new URL('head-to-head.html#a=Bahamas',source).href);
  await page.waitForFunction(()=>!!window.__H2H);
  const opponents=await csv();
  assert(opponents.some(x=>x.endsWith(',Records under review,First date uncertain,Last date uncertain')));
  assert.equal(opponents.find(x=>x.startsWith('Bermuda,')).split(',').at(-3),'1');
  assert(opponents.some(x=>x.endsWith(',0,FALSE,FALSE')));
  await page.goto(new URL('scoring.html',source).href);
  await page.locator('#tablebody .date').first().waitFor();
  const scored=await csv();
  assert(scored.some(x=>x.endsWith(suffix)));
  assert(scored.some(x=>x.endsWith(',Date under review,TRUE,SOUTH-RSA-1980-10-26-001')));
  assert(scored.some(x=>x.endsWith(',,FALSE,FRA-ENG-1991-10-19-001')));
  assert(scored.some(x=>x.endsWith(',,FALSE,PRT-WAL-1994-05-17-001')));
  for(const id of ['PRT-WAL-1994-05-17-001','TON-FJI-1988-06-01-001','FRA-ENG-1991-10-19-001','SCO-ENG-1991-10-26-001']){
   const result=rows.find(x=>x.endsWith(','+id));
   assert(result&&result.endsWith(',FALSE,'+id)&&!result.includes('under review'),id);
  }
  assert(scored.some(x=>x.endsWith(',,FALSE,WAL-PRT-2023-09-16-001')));

  // The selected periods can differ. One meeting may count on both sides.
  const era = async (a, b, first, second, counts, unique) => {
   const state=new URLSearchParams({mode:'compare',a,b,aFrom:first,aTo:first,bFrom:second,bTo:second,testsOnly:'0'});
   await page.goto(new URL('head-to-head.html#'+state,source).href);
   await page.locator('#era-comparison table').first().waitFor();
   const measure=page.locator('#era-comparison tr').filter({hasText:'Matches under review'});
   assert.deepEqual(await measure.locator('td').allTextContents(),counts.map(String));
   assert.equal(await measure.locator('.era-better,.era-worse').count(),0);
   assert.equal(await page.locator('#comparison-reviews li').count(),unique);
   const lines=await csv();
   assert.deepEqual(lines.filter(x=>x.startsWith('Matches under review,')),counts.length?['Matches under review,'+counts.join(',')]:[]);
   const status=await page.locator('#era-status').textContent();
   for(const n of counts)assert(status.includes(n+' under review.'));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  };
  await era('Bahamas','Bermuda','1996-11-01','1997-03-22',[1,0],1);
  await era('Bermuda','Bahamas','1997-03-22','1996-11-01',[0,1],1);
  await era('Bahamas','Bermuda','1996-11-01','1996-11-01',[1,1],1);
  await era('Wales','Portugal','1994-05-17','1994-05-17',[],0);
  await era('South Africa','Guinea','1980-10-26','2023-12-17',[1,1],2);
  await page.locator('#testsOnly').check();
  const filtered=await csv();
  assert(filtered.includes('Matches under review,0,1'));
  assert(filtered.includes('Non-Tests excluded,1,0'));
  assert.equal(await page.locator('#comparison-reviews li').count(),1);
 }

 await page.goto(new URL('rankings.html#source=archive&date=1996-11-01',source).href);
 await page.waitForFunction(()=>!!window.__TM);
 snapshot.ranks=await page.evaluate(wanted=>{
  const r=RUGBY_RANKINGS,order=r.sets.official_no_lions.rows;
  const out=[];
  for(const id of wanted){
   const entry=document.querySelector('#ranking-reviews a[href$="'+id+'"]').parentElement;
   const step=Number(entry.dataset.step),[day,h,a]=r.matches[order[step]];
   __TM.set({source:'archive',date:id.slice(-14,-4),unit:'match',cursor:step,dormant:'show',find:''});
   const pair=__TM.view().filter(x=>x.id===h||x.id===a).map(x=>[x.name,x.last===day,x.lastUncertain]);
   out.push({step,id,pair});
  }
  return out;
 },ids.slice(0,8));
 assert.equal(snapshot.ranks.length,8);
 for(const c of snapshot.ranks){assert.equal(c.pair.length,2);assert(c.pair.every(x=>x[1]&&x[2]===!baseline),JSON.stringify(c));}
 const rank=await csv(), header=rank.find(x=>x.includes('Last result date uncertain')).split(',');
 const idx=header.indexOf('Last result date uncertain');
 const rankDates=rank.filter(x=>['Thailand','Ceylon'].includes(x.split(',')[2]));
 assert(rankDates.length===2&&rankDates.every(x=>x.split(',')[idx]===expected),JSON.stringify(rankDates));
 snapshot.rankCSV=rankDates;
 assert.deepEqual(errors,[]);
 console.log('PASS',width,theme,expected,'eleven disputed dates, eight ranked and resolved controls, both team orders, weekdays, adjacent day, rivalry, opponents, scoring, independent team dates and rankings');
 results.push(snapshot);await page.close();
 }
 if(baseline)fs.writeFileSync(process.env.COLLECT_DATE_BASELINE,JSON.stringify(results,null,2));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
