const {chromium}=require('playwright'),assert=require('node:assert/strict');
const cases=[
 [215,'JAB-JPN-2006-06-24-001',38,8,'Dunedin','Carisbrook','14:30',3500,[6,4,0,0,0,1,0,1,0,0]],
 [225,'JPN-JAB-2007-06-24-001',3,51,'Tokyo','Prince Chichibu Memorial Ground','14:00',13123,[0,0,1,0,0,8,4,1,0,0]],
 [238,'MAOR-JPN-2008-06-28-001',65,22,'Napier','McLean Park','14:35',4000,[10,6,1,0,0,3,2,1,0,0]],
 [247,'JPN-JAB-2009-06-23-001',21,52,'Lautoka','Churchill Park','15:10',null,[3,3,0,0,0,8,6,0,0,0]]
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
   assert.deepEqual([d.home_score,d.away_score,d.city,d.stadium,d.attendance,d.country],[h,a,city,stadium,gate,n===225?'Japan':n===247?'Fiji':'New Zealand']);
   assert.deepEqual([d.full_intl,d.eligible,d.neutral,d.match_type],[0,0,n===247?1:0,'Non-Test']);
   assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(x=>d.ledger[x]),ledger);
   assert.equal(d.match_class,1);
   assert.ok(t.includes(ko));
   if(gate!==null)assert.ok(t.includes(gate.toLocaleString('en-US')));
   if(n===215){assert.match(t,/5,000/);assert.match(t,/14:36/);}
   if(n===225)assert.match(t,/14:11/);
   if(n===238){assert.match(t,/4,950/);assert.match(t,/14:40/);}
   if(n===247){assert.match(t,/Attendance remains open/);assert.match(t,/3,000/);assert.match(t,/300 for this match/);}
   assert.equal(await panel.locator('a[href^="https://adeac.jp/"]').count(),1);
   assert.equal(await panel.locator('a[href$="/print"]').count(),1);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.deepEqual(errors,[]);await p.close();
 }}finally{await b.close();}
 console.log('PASS Japan Pacific fixtures, four records, crowds, scheduled kick-offs, source notes, scoring and non-Test classification at 390 and 1440px.');
})().catch(e=>{console.error(e);process.exitCode=1;});

