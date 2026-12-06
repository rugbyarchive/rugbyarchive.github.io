const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
// Parse actual download bytes, including quoted multiline fields.
function parse(text){const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
 else if(c===','&&!quoted){row.push(cell);cell='';}else if(c==='\n'&&!quoted){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell='';}else cell+=c;}
 if(cell||row.length){row.push(cell);rows.push(row);}return rows;}
(async()=>{const b=await chromium.launch({channel:'msedge'});try{
 const p=await b.newPage();await p.route(/cloudflareinsights|formspree/,r=>r.abort());
 let archiveHead;
 async function download(){const wait=p.waitForEvent('download');await p.locator('#export').click();return parse(fs.readFileSync(await(await wait).path(),'utf8').replace(/^\uFEFF/,''));}
 for(const page of ['index','head-to-head','scoring','rankings']){
  await p.goto(process.env.SITE_URL+page+'.html');
  await p.waitForFunction(()=>window.__ARCHIVE||window.__H2H||window.__SC||window.__TM);
  if(page==='index')await p.evaluate(()=>__ARCHIVE.setFilters({team:'France',yearFrom:2022,yearTo:2022,dows:[6]}));
  if(page==='head-to-head')await p.evaluate(()=>__H2H.set({a:'France',b:'New Zealand',meetFrom:'2010-01-01',meetTo:'2022-12-31'}));
  if(page==='scoring')await p.evaluate(()=>__SC.set({team:'France',show:'bad'}));
  if(page==='rankings'){await p.evaluate(()=>__TM.set({source:'archive',date:'2022-11-28',find:'France'}));await p.locator('.tmoptions summary').click();}
  const url=p.url(),rows=await download();
  assert.equal(rows[0][0],'Exported at (UTC)');assert(Number.isFinite(Date.parse(rows[0][1])));
  assert.equal(rows.find(r=>r[0]==='View URL')[1],url);
  assert(rows.find(r=>r[0]==='View note')[1].includes('later data corrections'));
  const header=rows.findIndex(r=>r.includes('Match ID')||r[0]==='#');assert(header>0);
  for(const r of rows.slice(header+1))assert.equal(r.length,rows[header].length,'Rectangular table after context');
  if(page==='index'){
   archiveHead=rows[header];
   const summary=rows.find(r=>r[0]==='Filters')[1];assert(summary.includes('France')&&summary.includes('2022')&&summary.includes('Saturdays'));
   const dates=rows.slice(header+1).map(r=>r[0]);assert(dates.length>0&&dates.every(d=>d.startsWith('2022-')));
   for(const col of ['Home rating before','Away rating before'])for(const r of rows.slice(header+1))assert.match(r[rows[header].indexOf(col)],/^(?:-?\d+\.\d{2})?$/);
   // Synthetic test-hook label checks the actual dynamic header, not just quote().
   await p.evaluate(()=>__ARCHIVE.setFilters({team:'CSV, "Header"'}));
   const escaped=await download(),h=escaped.find(r=>r.includes('Match ID'));
   assert(h.includes('Result (CSV, "Header")'));assert.equal(h.length,rows[header].length);
  }
  if(page==='scoring'){assert.equal(rows.find(r=>r[0]==='Team')[1],'France');assert.equal(rows.find(r=>r[0]==='Selection')[1],'Own-era scores requiring review');
   for(const side of ['Home','Away'])for(const kind of ['Tries','Conversions','Penalty goals','Drop goals','Goals from marks','Penalty tries'])assert(archiveHead.includes(side+' '+kind)&&rows[header].includes(side+' '+kind));}
  if(page==='head-to-head')assert.equal(rows.find(r=>r[0]==='Meeting dates')[1],'2010-01-01 to 2022-12-31');
  if(page==='rankings'){
   assert.equal(rows.find(r=>r[0]==='Team search')[1],'France');
   const expected=await p.evaluate(()=>__TM.view().map(x=>[x.name,x.rating,x.impact,x.chg]));assert.equal(rows.length-header-1,expected.length);
   for(const [i,r] of rows.slice(header+1).entries()){
    assert.equal(r[rows[header].indexOf('Team')],expected[i][0]);
    for(const [j,col] of ['Rating','Matchday Δ pts','12m pts'].entries())assert.equal(r[rows[header].indexOf(col)],expected[i][j+1]==null?'':expected[i][j+1].toFixed(2));
   }
  }
 }
 await p.goto(process.env.SITE_URL+'rankings.html#source=world&date=2022-11-28');
 await p.waitForFunction(()=>window.__TM&&__TM.state().source==='world'&&__TM.view().length>0);
 if(!await p.locator('.tmoptions').evaluate(el=>el.open))await p.locator('.tmoptions summary').click();
 const official=await download();assert.equal(official.find(r=>r[0]==='Source')[1],'World Rugby published snapshots');
 const oh=official.findIndex(r=>r[0]==='#');
 for(const r of official.slice(oh+1))for(const col of ['Rating','Update Δ pts','12m pts'])assert.match(r[official[oh].indexOf(col)],/^(?:-?\d+\.\d{2})?$/);
 assert.deepEqual(await p.evaluate(()=>[null,undefined,0,3.387200000000007,-0.00001].map(RUGBY_CSV.rating)),['','','0.00','3.39','0.00']);
 // Context follows the same quoting contract as table fields, including commas/newlines.
 const pending=p.waitForEvent('download');await p.evaluate(()=>RUGBY_CSV.download(['A,B','0,'], 'context-fixture.csv',[['Filters','A, "B"\nC']]));
 const fixture=parse(fs.readFileSync(await(await pending).path(),'utf8').replace(/^\uFEFF/,''));assert.deepEqual(fixture.find(r=>r[0]==='Filters'),['Filters','A, "B"\nC']);
 console.log('PASS CSV context: all four actual downloads retain selection/link/time metadata and rectangular tables; rating precision, nulls, zeros and quoted multiline context checked.');
 }finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
