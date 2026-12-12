const {chromium}=require('playwright'),assert=require('node:assert/strict');
// These are the archived score and event orders. Some World Rugby records list the sides in reverse.
const fixtures=[
 ["ENG-USA-2007-09-08-001",28,10,36726,35000,"Lens","18:00",10076,9,[3,2,3,0,0,1,1,1,0,0],"France","Stade Felix Bollaert","Pool A",1,351],
 ["SAM-RSA-2007-09-09-001",7,59,44859,46575,"Paris","16:00",10078,9,[1,1,0,0,0,8,5,3,0,0],"France","Parc des Princes","Pool A",1,351],
 ["TON-USA-2007-09-12-001",25,15,24243,25000,"Montpellier","14:00",10082,10,[3,2,2,0,0,2,1,1,0,0],"France","Stade de la Mosson","Pool A",1,352],
 ["ENG-RSA-2007-09-14-001",0,36,79700,77523,"Paris","21:00",10085,10,[0,0,0,0,0,3,3,5,0,0],"France","Stade de France","Pool A",1,352],
 ["SAM-TON-2007-09-16-001",15,19,24123,29000,"Montpellier","16:00",10090,11,[0,0,5,0,0,1,1,4,0,0],"France","Stade de la Mosson","Pool A",1,353],
 ["RSA-TON-2007-09-22-001",30,25,40069,39000,"Lens","14:00",10096,11,[4,2,2,0,0,3,2,2,0,0],"France","Stade Felix Bollaert","Pool A",1,353],
 ["ENG-SAM-2007-09-22-001",44,22,37022,37000,"Nantes","16:00",10097,12,[4,3,4,2,0,1,1,5,0,0],"France","Stade de la Beaujoire","Pool A",1,354],
 ["SAM-USA-2007-09-26-001",25,21,34124,24200,"St-Etienne","20:00",10104,12,[3,2,2,0,0,2,1,3,0,0],"France","Stade Geoffroy-Guichard","Pool A",1,354],
 ["ENG-TON-2007-09-28-001",36,20,45085,35000,"Paris","21:00",10105,13,[4,2,2,2,0,2,2,2,0,0],"France","Parc des Princes","Pool A",1,355],
 ["RSA-USA-2007-09-30-001",64,15,30485,28750,"Montpellier","20:00",10112,13,[9,8,1,0,0,2,1,1,0,0],"France","Stade de la Mosson","Pool A",1,355],
 ["AUS-JPN-2007-09-08-001",91,3,40043,59500,"Lyon","15:45",10075,14,[13,10,2,0,0,0,0,1,0,0],"France","Stade Gerland","Pool B",1,356],
 ["CAN-WAL-2007-09-09-001",17,42,36939,37500,"Nantes","14:00",10077,15,[3,1,0,0,0,5,4,3,0,0],"France","Stade de la Beaujoire","Pool B",1,356],
 ["FJI-JPN-2007-09-12-001",35,31,34995,34500,"Toulouse","18:00",10083,15,[4,3,3,0,0,3,2,4,0,0],"France","Municipal Stadium","Pool B",1,357],
 ["WAL-AUS-2007-09-15-001",20,32,71022,72000,"Cardiff","14:00",10087,16,[2,2,2,0,0,4,3,1,1,0],"Wales","Millennium Stadium","Pool B",0,357],
 ["CAN-FJI-2007-09-16-001",16,29,21175,45000,"Cardiff","13:00",10089,16,[1,1,3,0,0,4,3,1,0,0],"Wales","Millennium Stadium","Pool B",1,358],
 ["WAL-JPN-2007-09-20-001",72,18,42558,35245,"Cardiff","20:00",10094,17,[11,7,1,0,0,2,1,2,0,0],"Wales","Millennium Stadium","Pool B",0,358],
 ["AUS-FJI-2007-09-23-001",55,12,32231,28000,"Montpellier","14:30",10099,17,[7,4,3,1,0,2,1,0,0,0],"France","Stade de la Mosson","Pool B",1,359],
 ["CAN-JPN-2007-09-25-001",12,12,33810,30500,"Bordeaux","18:00",10101,18,[2,1,0,0,0,2,1,0,0,0],"France","Stade Chaban Delmas","Pool B",1,359],
 ["AUS-CAN-2007-09-29-001",37,6,33805,33200,"Bordeaux","15:00",10107,18,[6,2,1,0,0,0,0,2,0,0],"France","Stade Chaban Delmas","Pool B",1,360],
 ["FJI-WAL-2007-09-29-001",38,34,37080,34000,"Nantes","17:00",10108,19,[4,3,4,0,0,5,3,1,0,0],"France","Stade de la Beaujoire","Pool B",1,360],
 ["ITA-NZL-2007-09-08-001",14,76,58612,60027,"Marseille","13:45",10074,20,[2,2,0,0,0,11,9,1,0,0],"France","Stade Velodrome","Pool C",1,361],
 ["PRT-SCO-2007-09-09-001",10,56,34162,34044,"St-Etienne","18:00",10079,20,[1,1,1,0,0,8,8,0,0,0],"France","Stade Geoffroy-Guichard","Pool C",1,361],
 ["ITA-ROU-2007-09-12-001",24,18,44241,45000,"Marseille","20:00",10084,21,[2,1,4,0,0,2,1,2,0,0],"France","Stade Velodrome","Pool C",1,362],
 ["NZL-PRT-2007-09-15-001",108,13,40729,40000,"Lyon","13:00",10086,21,[16,14,0,0,0,1,1,1,1,0],"France","Stade Gerland","Pool C",1,362],
 ["SCO-ROU-2007-09-18-001",42,0,31222,40000,"Edinburgh","20:00",10092,22,[6,6,0,0,0,0,0,0,0,0],"Scotland","Murrayfield","Pool C",0,363],
 ["ITA-PRT-2007-09-19-001",31,5,45476,40000,"Paris","20:00",10093,22,[3,2,4,0,0,1,0,0,0,0],"France","Parc des Princes","Pool C",1,363],
 ["SCO-NZL-2007-09-23-001",0,40,64558,65000,"Edinburgh","16:00",10100,23,[0,0,0,0,0,6,2,2,0,0],"Scotland","Murrayfield","Pool C",0,364],
 ["PRT-ROU-2007-09-25-001",10,14,35526,25000,"Toulouse","20:00",10102,23,[1,1,1,0,0,2,2,0,0,0],"France","Municipal Stadium","Pool C",1,364],
 ["NZL-ROU-2007-09-29-001",85,8,35608,34500,"Toulouse","13:00",10106,24,[13,10,0,0,0,1,0,1,0,0],"France","Municipal Stadium","Pool C",1,365],
 ["ITA-SCO-2007-09-29-001",16,18,34701,32000,"St-Etienne","21:00",10109,24,[1,1,3,0,0,0,0,6,0,0],"France","Stade Geoffroy-Guichard","Pool C",1,365],
 ["FRA-ARG-2007-09-07-001",12,17,79312,79507,"Saint-Denis","21:00",10073,25,[0,0,4,0,0,1,0,4,0,0],"France","Stade de France","Pool D",0,366],
 ["IRE-NAM-2007-09-09-001",32,17,33694,33945,"Bordeaux","20:00",10080,26,[5,2,1,0,0,2,2,1,0,0],"France","Stade Chaban Delmas","Pool D",1,366],
 ["ARG-GEO-2007-09-11-001",33,3,40240,40000,"Lyon","20:00",10081,26,[4,2,3,0,0,0,0,1,0,0],"France","Stade Gerland","Pool D",1,367],
 ["GEO-IRE-2007-09-15-001",10,14,33807,32000,"Bordeaux","21:00",10088,27,[1,1,1,0,0,2,2,0,0,0],"France","Stade Chaban Delmas","Pool D",1,367],
 ["FRA-NAM-2007-09-16-001",87,10,35339,30000,"Toulouse","21:00",10091,27,[13,11,0,0,0,1,1,0,1,0],"France","Municipal Stadium","Pool D",0,368],
 ["FRA-IRE-2007-09-21-001",25,3,80267,79000,"Saint-Denis","21:00",10095,28,[2,0,5,0,0,0,0,0,1,0],"France","Stade de France","Pool D",0,368],
 ["ARG-NAM-2007-09-22-001",63,3,55067,55000,"Marseille","21:00",10098,28,[9,6,2,0,0,0,0,1,0,0],"France","Stade Velodrome","Pool D",1,369],
 ["GEO-NAM-2007-09-26-001",30,0,32549,25500,"Lens","18:00",10103,29,[3,3,3,0,0,0,0,0,0,0],"France","Stade Felix Bollaert","Pool D",1,369],
 ["FRA-GEO-2007-09-30-001",64,7,58695,58000,"Marseille","15:00",10110,29,[9,5,3,0,0,1,1,0,0,0],"France","Stade Velodrome","Pool D",0,370],
 ["ARG-IRE-2007-09-30-001",30,15,45450,44000,"Paris","17:00",10111,30,[2,1,3,3,0,2,1,1,0,0],"France","Parc des Princes","Pool D",1,370]
];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [390,1440]){
   const p=await browser.newPage({viewport:{width,height:950}}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   const base=process.env.SITE_URL.replace(/\/?$/,'/');
   for(const [mid,home,away,gate,alt,city,ko,wr,page,events,country,stadium,pool,neutral,book] of fixtures){
    await p.goto(new URL('index.html#match='+mid,base).href);
    const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+mid+'.'});
    await drawer.getByText('Match ID: '+mid+'.',{exact:true}).waitFor();
    const panel=drawer.locator('.match-evidence').first();
    await panel.getByText(/scheduled local kick-off/).first().waitFor();
    const text=await panel.innerText();
    assert.ok(text.includes('IRB World Rugby Yearbook 2008, p. '+page),mid);
    assert.ok(text.includes('was '+ko),mid);
    assert.ok(text.includes(gate.toLocaleString('en-US')));
    const hrefs=await panel.locator('a').evaluateAll(nodes=>nodes.map(a=>a.href));
    assert.ok(text.includes('p. '+book+' (PDF page '+(book+18)+')'),mid);
    assert.ok(hrefs.some(x=>x.endsWith('/rugby/v3/match/'+wr)),mid);
    assert.ok(hrefs.some(x=>x.includes('ferugby.es/')),mid);
    assert.ok(hrefs.some(x=>x.includes('skysports.com/')),mid);
    assert.ok(text.includes(alt.toLocaleString('en-US')),mid);assert.match(text,/provisionally/);
    if(country!=='France')assert.ok(text.includes(ko+' BST'),mid);
    if(wr===10083)assert.match(text,/Onishi and Leawere/);
    if(wr===10079)assert.match(text,/ten conversions/);
    if(wr===10111)assert.match(text,/Ireland 5–30 Argentina/);
    if(wr===10105)assert.match(text,/England 35–20 Tonga/);
    if(wr===10089)assert.ok(hrefs.some(x=>x.includes('theguardian.com/')));
    const f=await p.evaluate(id=>{
     const d=RUGBY_DATA,index=d.rows.findIndex(r=>r[d.fields.indexOf('match_id')]===id),row=d.rows[index];
     const f=Object.fromEntries(d.fields.map((k,i)=>[k,row[i]]));
     for(const k of ['stadium','city','country','match_type','competition'])f[k]=d.lookups[k][f[k]];
     f.breakdown=d.breakdowns[String(index)];return f;
    },mid);
    assert.deepEqual([f.home_score,f.away_score,f.neutral,f.attendance,f.city,f.country,f.match_type],[home,away,neutral,gate,city,country,pool],mid);
    assert.equal(f.stadium,stadium);
    assert.equal(f.competition,'2007 Rugby World Cup');
    assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(i=>f.breakdown[i]),events);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   }
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('PASS 40 World Cup 2007 pool matches at 390 and 1440px. Local schedules, book pages, 40 attendance conflicts and ledgers checked.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

