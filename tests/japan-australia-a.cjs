const {chromium}=require('playwright'),assert=require('node:assert/strict');
const cases=[
 [184,'JPN-AUSA-2003-06-05-001',5,63,'Osaka','Nagai Second Stadium','19:00',null,[1,0,0,0,0,9,9,0,0,0]],
 [185,'JPN-AUSA-2003-06-08-001',15,66,'Tokyo','Prince Chichibu Memorial Ground','13:00',20000,[2,1,1,0,0,10,8,0,0,0]],
 [223,'AUSA-JPN-2007-06-09-001',71,10,'Townsville','Dairy Farmers Stadium','18:00',4745,[10,9,1,0,0,1,1,1,0,0]],
 [235,'JPN-AUSA-2008-06-08-001',21,42,'Fukuoka','Level-5 Stadium','14:00',7493,[2,1,2,1,0,6,6,0,0,0]]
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
   assert.deepEqual([d.home_score,d.away_score,d.city,d.stadium,d.attendance,d.country],[h,a,city,stadium,gate,n===223?'Australia':'Japan']);
   assert.deepEqual([d.full_intl,d.eligible,d.neutral,d.match_type],[0,0,0,'Non-Test']);
   assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(x=>d.ledger[x]),ledger);
   assert.ok(t.includes(ko));
   if(gate)assert.ok(t.includes(gate.toLocaleString('en-US')));
   else {assert.match(t,/15,000/);assert.match(t,/left attendance open/);}
   if(n<=185){assert.match(t,/scheduled local kick-off/);assert.ok(await panel.locator('a[href$="52/?p=315"]').count());assert.ok(await panel.locator('a[href$="53/?p=8"]').count());}
   if(n===184){assert.match(t,/President’s XV/);assert.match(t,/about 5,000/);}
   if(n===185)assert.match(t,/estimate/);
   if(n===223){assert.match(t,/4,433/);assert.match(t,/18:08/);}
   if(n===235)assert.match(t,/Best Denki/);
   assert.equal(await panel.locator('a[href^="https://adeac.jp/"]').count(),n<=185?4:2);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.deepEqual(errors,[]);await p.close();
 }}finally{await b.close();}
 console.log('PASS Japan v Australia A, four head-to-head records, crowds, scheduled kick-offs, source notes, scoring and non-Test classification at 390 and 1440px.');
})().catch(e=>{console.error(e);process.exitCode=1;});

