const {chromium}=require('playwright'),assert=require('node:assert/strict');
// These are the archived score and event orders. Some World Rugby records list the sides in reverse.
const fixtures=[
 ['FRA-ENG-2007-10-13-001',9,14,80283,75000,0,'Paris','Semi-final',10345,35,[0,0,3,0,0,1,0,2,1,0]],
 ['ARG-RSA-2007-10-14-001',13,37,77055,80000,1,'Saint-Denis','Semi-final',10347,36,[1,1,2,0,0,4,4,3,0,0]],
 ['FRA-ARG-2007-10-19-001',10,34,45958,45000,0,'Paris','Official International',10348,37,[1,1,1,0,0,5,3,1,0,0]],
 ['ENG-RSA-2007-10-20-001',6,15,80430,null,1,'Paris','Final',10349,38,[0,0,2,0,0,0,0,5,0,0]],
 ['FRA-SAM-2009-11-21-001',43,5,53959,67834,0,'Saint-Denis','Official International',null,581,[7,4,0,0,0,1,0,0,0,0]]
];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [390,1440]){
   const p=await browser.newPage({viewport:{width,height:950}}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   const base=process.env.SITE_URL.replace(/\/?$/,'/');
   for(const [mid,home,away,gate,alt,neutral,city,type,wr,page,events] of fixtures){
    await p.goto(new URL('index.html#match='+mid,base).href);
    const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+mid+'.'});
    await drawer.getByText('Match ID: '+mid+'.',{exact:true}).waitFor();
    const panel=drawer.locator('.match-evidence').first();
    await panel.getByText(/local kick-off/).waitFor();
    const text=await panel.innerText();
    assert.ok(text.includes('IRB World Rugby Yearbook '+(wr?'2008':'2011')+', p. '+page),mid);
    assert.ok(text.includes(wr?'21:00':'18:00'));assert.ok(text.includes(gate.toLocaleString('en-US')));
    const hrefs=await panel.locator('a').evaluateAll(nodes=>nodes.map(a=>a.href));
    if(wr){
     assert.ok(text.includes('p. '+(page<37?373:374)+' (PDF page '+(page<37?391:392)+')'));
     assert.ok(hrefs.some(u=>u.endsWith('/rugby/v3/match/'+wr)),mid);
     assert.ok(hrefs.some(u=>u.endsWith('3830.pdf#page=9')));
     if(page===38)assert.ok(hrefs.some(u=>u.endsWith('3763.pdf#page=1')));
     else assert.ok(hrefs.some(u=>u.startsWith('https://web.archive.org/')&&u.includes('match='+(10117+page-35)+'/')));
    }else{
     assert.match(text,/withdrew an earlier World Cup book citation/);
     assert.doesNotMatch(await drawer.innerText(),/Peatey|CORROBORATED|135 of 135/);
     assert.match(text,/53,000/);assert.match(text,/54,000/);
     assert.ok(hrefs.some(u=>u.includes('ffr.fr/')&&u.endsWith('#page=31')));
    }
    if(alt){assert.ok(text.includes(alt.toLocaleString('en-US')));assert.match(text,/provisionally/);}
    else assert.doesNotMatch(text,/provisionally/);
    const f=await p.evaluate(id=>{
     const d=RUGBY_DATA,index=d.rows.findIndex(r=>r[d.fields.indexOf('match_id')]===id),row=d.rows[index];
     const f=Object.fromEntries(d.fields.map((k,i)=>[k,row[i]]));
     for(const k of ['stadium','city','country','match_type','competition'])f[k]=d.lookups[k][f[k]];
     f.breakdown=d.breakdowns[String(index)];return f;
    },mid);
    assert.deepEqual([f.home_score,f.away_score,f.neutral,f.attendance,f.city,f.country,f.match_type],[home,away,neutral,gate,city,'France',type]);
    assert.equal(f.stadium,page===37?'Parc des Princes':'Stade de France');
    assert.equal(f.competition,wr?'2007 Rugby World Cup':'2009 Autumn Internationals');
    assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(i=>f.breakdown[i]),events);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   }
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('PASS four 2007 knockouts and 2009 France–Samoa at 390 and 1440px. Schedules, source links, four attendance conflicts, five retained ledgers and the withdrawn citation checked.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

