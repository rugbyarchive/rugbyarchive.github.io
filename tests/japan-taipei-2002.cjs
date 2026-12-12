const {chromium}=require('playwright'),assert=require('node:assert/strict');
const canonical='JPN-TPE-2002-07-07-001',alternate='JPN-TPE-2002-07-06-001';
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
 for(const width of [390,1440]){const p=await b.newPage({viewport:{width,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  for(const id of [canonical,alternate]){
   await p.goto(process.env.SITE_URL+'index.html#match='+id);
   const drawer=p.locator('.drawer:visible').first();await drawer.getByText('Match ID: '+canonical+'.',{exact:true}).waitFor();
   await drawer.getByText(/Date corrected to Saturday 6 July 2002/).waitFor();
   assert.match(await drawer.innerText(),/19:00/);assert.equal(await drawer.locator('a.report-link').getAttribute('href'),'report.html?match='+canonical);
   assert.equal(await drawer.locator('.copylink').getAttribute('data-link'),'/index.html#match='+canonical);
   assert.equal(await drawer.locator('a[href*="adeac.jp/"]').count(),4);
   const text=await drawer.innerText();assert.match(text,/scheduled kick-off open/);assert.match(text,/13,500/);
   assert.match(text,/23 tries/);assert.match(text,/preceding Saturday/);
   const event=await p.evaluate(id=>{const d=RUGBY_DATA,i=d.rows.findIndex(r=>r[d.fields.indexOf('match_id')]===id),r=Object.fromEntries(d.fields.map((k,j)=>[k,d.rows[i][j]]));return [r.eligible,r.full_intl,r.world_cup,r.attendance,r.neutral,d.lookups.stadium[r.stadium],d.lookups.city[r.city],d.lookups.competition[r.competition],[0,1,2,3,5,6,7,8,9,11].map(k=>d.breakdowns[i][k])]},canonical);
   assert.deepEqual(event,[1,1,0,13500,0,'National Stadium','Tokyo','2003 Rugby World Cup qualifying',[23,20,0,0,0,0,0,1,0,0]]);
   assert.equal(await p.locator('.fchip.warn').count(),0);
   const records=await p.evaluate(({canonical,alternate})=>{const d=RUGBY_DATA,f=Object.fromEntries(d.fields.map((x,i)=>[x,i]));return d.rows.filter(r=>[canonical,alternate].includes(r[f.match_id])).map(r=>[r[f.match_id],r[f.date],r[f.home_score],r[f.away_score]]);},{canonical,alternate});
   assert.deepEqual(records,[[canonical,'2002-07-06',155,3]]);
   await p.goto(process.env.SITE_URL+'report.html?match='+id);await p.locator('#report-form:visible').waitFor();
   assert.equal(await p.locator('#report-id').inputValue(),canonical);assert.match(await p.locator('#report-fixture').inputValue(),/^2002-07-06 .*Japan 155.3 Chinese Taipei$/);
   assert.equal(await p.locator('#report-back').getAttribute('href'),new URL('index.html#match='+canonical,process.env.SITE_URL).href);
  }
  // A legacy row-number link still resolves through its original canonical key.
  await p.goto(process.env.SITE_URL+'index.html#match='+alternate);
  await p.locator('.drawer:visible').first().getByText('Match ID: '+canonical+'.',{exact:true}).waitFor();
  const row=await p.evaluate(id=>Object.entries(RUGBY_LEGACY_MATCH_IDS).find(([k,v])=>v===id)[0],canonical);
  await p.goto(process.env.SITE_URL+'report.html?match='+row);await p.locator('#report-form:visible').waitFor();assert.equal(await p.locator('#report-id').inputValue(),canonical);
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log('PASS permanent match links: original/corrected-date/legacy-row links resolve one record; sources,6 July,copy and report identity preserved;390/1440; no submissions.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
