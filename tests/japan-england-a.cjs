const {chromium}=require('playwright'),assert=require('node:assert/strict');
const cases=[
 [187,'JPN-ENGA-2003-07-03-001',10,37,'Chofu','Ajinomoto Stadium','19:00',8000,[1,1,1,0,0,5,3,2,0,0]],
 [188,'JPN-ENGA-2003-07-06-001',20,55,'Tokyo','National Stadium',null,25000,[2,2,2,0,0,9,5,0,0,0]]
];
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:960}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  for(const [n,mid,h,a,city,stadium,ko,gate,ledger] of cases){
   await p.goto(new URL('index.html#match='+mid,process.env.SITE_URL).href);
   const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+mid+'.'});
   const panel=drawer.locator('.match-evidence').first();await panel.getByText('Japan awarded caps for match '+n+'.',{exact:false}).waitFor();
   const t=await panel.innerText();assert.match(t,/non-Test with no rating change/);
   const d=await p.evaluate(id=>{
    const a=RUGBY_DATA,rows=a.rows.filter(r=>r[a.fields.indexOf('match_id')]===id);
    if(rows.length!==1)throw Error('Identity mismatch');
    const f=Object.fromEntries(a.fields.map((k,i)=>[k,rows[0][i]]));
    for(const k of ['city','country','stadium','competition','match_type'])f[k]=a.lookups[k][f[k]];
    f.ledger=a.breakdowns[String(a.rows.indexOf(rows[0]))];return f;
   },mid);
   assert.deepEqual([d.home_score,d.away_score,d.city,d.stadium,d.attendance,d.country],[h,a,city,stadium,gate,'Japan']);
   assert.deepEqual([d.full_intl,d.eligible,d.neutral,d.match_type],[0,0,0,'Non-Test']);
   assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(x=>d.ledger[x]),ledger);
   assert.equal(d.match_class,1);
   assert.equal(await p.evaluate(id=>RUGBY_MATCH_EVIDENCE[id].kickoff_local||null,mid),ko);
   assert.ok(t.includes(gate.toLocaleString('en-US')));
   assert.match(t,/provisional estimate/);
   if(n===187){assert.match(t,/Japan Select XV/);assert.match(t,/19:00/);}
   if(n===188){assert.match(t,/14:10/);assert.match(t,/scheduled kick-off open/);}
   assert.equal(await panel.locator('a[href^="https://adeac.jp/"]').count(),4);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.deepEqual(errors,[]);await p.close();
 }}finally{await b.close();}
 console.log('PASS Japan England A fixtures, two records, crowds, scheduled kick-offs, source notes, scoring and non-Test classification at 390 and 1440px.');
})().catch(e=>{console.error(e);process.exitCode=1;});

