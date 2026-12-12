const {chromium}=require('playwright'),assert=require('node:assert/strict');
// These are the archived score and event orders. Some World Rugby records list the sides in reverse.
const fixtures=[
 ['AUS-ENG-2007-10-06-001',10,12,59102,58000,'Marseille','15:00',10341,31,[1,1,1,0,0,0,0,4,0,0]],
 ['FRA-NZL-2007-10-06-001',20,18,71699,72000,'Cardiff','20:00',10342,32,[2,2,2,0,0,2,1,2,0,0]],
 ['FJI-RSA-2007-10-07-001',20,37,55943,57500,'Marseille','15:00',10343,33,[2,2,2,0,0,5,3,2,0,0]],
 ['ARG-SCO-2007-10-07-001',19,13,76866,75000,'Paris','21:00',10344,34,[1,1,3,1,0,1,1,2,0,0]]
];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [390,1440]){
   const p=await browser.newPage({viewport:{width,height:950}}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   const base=process.env.SITE_URL.replace(/\/?$/,'/');
   for(const [mid,home,away,gate,alt,city,ko,wr,page,events] of fixtures){
    await p.goto(new URL('index.html#match='+mid,base).href);
    const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+mid+'.'});
    await drawer.getByText('Match ID: '+mid+'.',{exact:true}).waitFor();
    const panel=drawer.locator('.match-evidence').first();
    await panel.getByText(/local kick-off/).waitFor();
    const text=await panel.innerText();
    assert.ok(text.includes('IRB World Rugby Yearbook 2008, p. '+page),mid);
    assert.ok(text.includes('was '+ko),mid);
    assert.ok(text.includes(gate.toLocaleString('en-US')));
    const hrefs=await panel.locator('a').evaluateAll(nodes=>nodes.map(a=>a.href));
    assert.ok(text.includes('p. '+(page<33?371:372)+' (PDF page '+(page<33?389:390)+')'));
    assert.ok(hrefs.some(u=>u.endsWith('/rugby/v3/match/'+wr)),mid);
    assert.ok(hrefs.some(u=>u.endsWith('3830.pdf#page=9')));
    assert.ok(hrefs.some(u=>u.startsWith('https://web.archive.org/')&&u.includes('match='+(10113+page-31)+'/')));
    assert.ok(text.includes(alt.toLocaleString('en-US')));assert.match(text,/provisionally/);
    if(city==='Cardiff'){
     assert.match(text,/20:00 BST/);assert.match(text,/21:00/);assert.match(text,/71,669/);
     assert.ok(hrefs.some(u=>u.includes('theguardian.com/')));
     assert.ok(hrefs.some(u=>u.includes('ferugby.es/')&&u.endsWith('#page=3')));
    }
    const f=await p.evaluate(id=>{
     const d=RUGBY_DATA,index=d.rows.findIndex(r=>r[d.fields.indexOf('match_id')]===id),row=d.rows[index];
     const f=Object.fromEntries(d.fields.map((k,i)=>[k,row[i]]));
     for(const k of ['stadium','city','country','match_type','competition'])f[k]=d.lookups[k][f[k]];
     f.breakdown=d.breakdowns[String(index)];return f;
    },mid);
    assert.deepEqual([f.home_score,f.away_score,f.neutral,f.attendance,f.city,f.country,f.match_type],[home,away,1,gate,city,city==='Cardiff'?'Wales':'France','Quarter-final']);
    assert.equal(f.stadium,city==='Marseille'?'Stade Velodrome':city==='Cardiff'?'Millennium Stadium':'Stade de France');
    assert.equal(f.competition,'2007 Rugby World Cup');
    assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(i=>f.breakdown[i]),events);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   }
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('PASS four 2007 quarter-finals at 390 and 1440px. Local schedules, book pages, four attendance conflicts and ledgers checked.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

