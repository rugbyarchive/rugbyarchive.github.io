const {chromium}=require('playwright'),assert=require('node:assert/strict');
// These are the archived score and event orders. Some World Rugby records list the sides in reverse.
// For each row, event counts are tries, conversions, penalties, drops and separate seven-point penalty tries per side.
const fixtures=[
 ["AUS-ARG-2003-10-10-001",24,8,81350,1,"Sydney","20:30",8171,158,[2,1,4,0,0,1,0,1,0,0],"Australia","Telstra Stadium","Pool A",0,325],
 ["ITA-NZL-2003-10-11-001",7,70,40715,2,"Melbourne","14:30",8176,158,[1,1,0,0,0,11,6,1,0,0],"Australia","Telstra Dome","Pool D",1,340],
 ["IRE-ROU-2003-10-11-001",45,17,19193,3,"Gosford","17:00",8175,158,[5,4,4,0,0,2,2,1,0,0],"Australia","Central Coast Stadium","Pool A",1,325],
 ["FJI-FRA-2003-10-11-001",18,61,46795,4,"Brisbane","19:30",8180,159,[2,1,2,0,0,7,4,6,0,0],"Australia","Suncorp Stadium","Pool B",1,330],
 ["RSA-URY-2003-10-11-001",72,6,16936,5,"Perth","20:00",8172,159,[12,6,0,0,0,0,0,2,0,0],"Australia","Subiaco Oval","Pool C",1,335],
 ["CAN-WAL-2003-10-12-001",10,41,24874,6,"Melbourne","18:00",8179,159,[1,1,0,1,0,5,5,2,0,0],"Australia","Telstra Dome","Pool D",1,0],
 ["JPN-SCO-2003-10-12-001",11,32,19170,7,"Townsville","20:00",8178,160,[1,0,2,0,0,5,2,1,0,0],"Australia","Dairy Farmers Stadium","Pool B",1,0],
 ["ENG-GEO-2003-10-12-001",84,6,25501,8,"Perth","20:00",8177,160,[12,9,2,0,0,0,0,2,0,0],"Australia","Subiaco Oval","Pool C",1,335],
 ["ARG-NAM-2003-10-14-001",67,14,17887,9,"Gosford","19:30",8181,160,[10,7,1,0,0,2,2,0,0,0],"Australia","Central Coast Stadium","Pool A",1,326],
 ["FJI-USA-2003-10-15-001",19,18,30990,10,"Brisbane","17:00",8183,161,[1,1,4,0,0,2,1,2,0,0],"Australia","Suncorp Stadium","Pool B",1,331],
 ["ITA-TON-2003-10-15-001",36,12,18967,11,"Canberra","19:30",8182,161,[3,3,5,0,0,2,1,0,0,0],"Australia","Canberra Stadium","Pool D",1,0],
 ["SAM-URY-2003-10-15-001",60,13,22020,12,"Perth","20:00",8184,161,[10,5,0,0,0,2,0,1,0,0],"Australia","Subiaco Oval","Pool C",1,336],
 ["CAN-NZL-2003-10-17-001",6,68,38899,13,"Melbourne","19:30",8185,162,[0,0,2,0,0,10,9,0,0,0],"Australia","Telstra Dome","Pool D",1,341],
 ["AUS-ROU-2003-10-18-001",90,8,48778,14,"Brisbane","16:00",8187,162,[13,11,1,0,0,1,0,1,0,0],"Australia","Suncorp Stadium","Pool A",0,0],
 ["FRA-JPN-2003-10-18-001",51,29,21309,15,"Townsville","19:00",8188,162,[6,6,3,0,0,2,2,5,0,0],"Australia","Dairy Farmers Stadium","Pool B",1,331],
 ["ENG-RSA-2003-10-18-001",25,6,38834,16,"Perth","20:00",8186,163,[1,1,4,2,0,0,0,2,0,0],"Australia","Subiaco Oval","Pool C",1,336],
 ["TON-WAL-2003-10-19-001",20,27,19806,17,"Canberra","18:00",8189,163,[3,1,1,0,0,2,1,4,1,0],"Australia","Canberra Stadium","Pool D",1,342],
 ["IRE-NAM-2003-10-19-001",64,7,35382,18,"Sydney","20:00",8193,163,[10,7,0,0,0,1,1,0,0,0],"Australia","Aussie Stadium","Pool A",1,0],
 ["GEO-SAM-2003-10-19-001",9,46,21507,19,"Perth","20:00",8190,164,[0,0,2,1,0,6,5,2,0,0],"Australia","Subiaco Oval","Pool C",1,0],
 ["SCO-USA-2003-10-20-001",39,15,46796,20,"Brisbane","19:30",8191,164,[5,4,2,0,0,0,0,5,0,0],"Australia","Suncorp Stadium","Pool B",1,0],
 ["CAN-ITA-2003-10-21-001",14,19,20515,21,"Canberra","19:30",8194,164,[1,0,3,0,0,1,1,4,0,0],"Australia","Canberra Stadium","Pool D",1,342],
 ["ARG-ROU-2003-10-22-001",50,3,33673,22,"Sydney","20:30",8192,165,[7,6,1,0,0,0,0,1,0,0],"Australia","Aussie Stadium","Pool A",1,327],
 ["FJI-JPN-2003-10-23-001",41,13,17269,23,"Townsville","20:00",8195,165,[5,2,4,0,0,1,1,1,1,0],"Australia","Dairy Farmers Stadium","Pool B",1,0],
 ["NZL-TON-2003-10-24-001",91,7,47588,24,"Brisbane","17:30",8196,165,[13,13,0,0,0,1,1,0,0,0],"Australia","Suncorp Stadium","Pool D",1,343],
 ["GEO-RSA-2003-10-24-001",19,46,34308,25,"Sydney","20:00",8200,166,[1,1,4,0,0,7,4,1,0,0],"Australia","Aussie Stadium","Pool C",1,337],
 ["AUS-NAM-2003-10-25-001",142,0,28196,26,"Adelaide","15:30",8197,166,[22,16,0,0,0,0,0,0,0,0],"Australia","Adelaide Oval","Pool A",0,0],
 ["ITA-WAL-2003-10-25-001",15,27,22641,27,"Canberra","18:30",8198,166,[0,0,5,0,0,3,3,2,0,0],"Australia","Canberra Stadium","Pool D",1,343],
 ["FRA-SCO-2003-10-25-001",51,9,78974,28,"Sydney","20:30",8199,167,[5,4,4,2,0,0,0,3,0,0],"Australia","Telstra Stadium","Pool B",1,333],
 ["ARG-IRE-2003-10-26-001",15,16,28803,29,"Adelaide","18:00",8202,167,[0,0,3,2,0,1,1,3,0,0],"Australia","Adelaide Oval","Pool A",1,0],
 ["ENG-SAM-2003-10-26-001",35,22,50647,30,"Melbourne","20:30",8201,167,[4,3,2,1,0,1,1,5,0,0],"Australia","Telstra Dome","Pool C",1,338],
 ["JPN-USA-2003-10-27-001",26,39,19653,31,"Gosford","19:30",8203,168,[2,2,4,0,0,5,4,2,0,0],"Australia","Central Coast Stadium","Pool B",1,333],
 ["GEO-URY-2003-10-28-001",12,24,28576,32,"Sydney","19:30",8206,168,[0,0,4,0,0,3,3,1,0,0],"Australia","Aussie Stadium","Pool C",1,0],
 ["CAN-TON-2003-10-29-001",24,7,15630,33,"Wollongong","19:30",8207,168,[2,1,4,0,0,1,1,0,0,0],"Australia","WIN Stadium","Pool D",1,0],
 ["NAM-ROU-2003-10-30-001",7,37,15457,34,"Launceston","20:00",8208,169,[1,1,0,0,0,5,3,2,0,0],"Australia","York Park","Pool A",1,329],
 ["FRA-USA-2003-10-31-001",41,14,17833,35,"Wollongong","19:30",8205,169,[5,2,3,1,0,2,2,0,0,0],"Australia","WIN Stadium","Pool B",1,334],
 ["FJI-SCO-2003-11-01-001",20,22,38137,36,"Sydney","16:00",8204,169,[2,2,2,0,0,1,1,5,0,0],"Australia","Aussie Stadium","Pool B",1,334],
 ["SAM-RSA-2003-11-01-001",10,60,48496,37,"Brisbane","17:30",8209,170,[1,1,1,0,0,8,7,1,1,0],"Australia","Suncorp Stadium","Pool C",1,339],
 ["AUS-IRE-2003-11-01-001",17,16,54206,38,"Melbourne","20:35",8210,170,[1,0,3,1,0,1,1,2,1,0],"Australia","Telstra Dome","Pool A",0,0],
 ["ENG-URY-2003-11-02-001",111,13,46233,39,"Brisbane","17:30",8212,170,[17,13,0,0,0,1,1,2,0,0],"Australia","Suncorp Stadium","Pool C",1,0],
 ["NZL-WAL-2003-11-02-001",53,37,80012,40,"Sydney","20:35",8211,171,[8,5,1,0,0,4,4,3,0,0],"Australia","Telstra Stadium","Pool D",1,344],
 ["NZL-RSA-2003-11-08-001",29,9,40734,41,"Melbourne","18:30",8213,171,[3,1,3,1,0,0,0,3,0,0],"Australia","Telstra Dome","Quarter-final",1,345],
 ["AUS-SCO-2003-11-08-001",33,16,45412,42,"Brisbane","20:00",8214,171,[3,3,4,0,0,1,1,2,1,0],"Australia","Suncorp Stadium","Quarter-final",0,345],
 ["FRA-IRE-2003-11-09-001",43,21,33134,43,"Melbourne","18:30",8215,172,[4,4,5,0,0,3,3,0,0,0],"Australia","Telstra Dome","Quarter-final",1,0],
 ["ENG-WAL-2003-11-09-001",28,17,45252,44,"Brisbane","20:00",8217,172,[1,1,6,1,0,3,1,0,0,0],"Australia","Suncorp Stadium","Quarter-final",1,0],
 ["AUS-NZL-2003-11-15-001",22,10,82444,45,"Sydney","20:00",8218,172,[1,1,5,0,0,1,1,1,0,0],"Australia","Telstra Stadium","Semi-final",0,347],
 ["ENG-FRA-2003-11-16-001",24,7,82346,46,"Sydney","20:00",8219,173,[0,0,5,3,0,1,1,0,0,0],"Australia","Telstra Stadium","Semi-final",1,347],
 ["FRA-NZL-2003-11-20-001",13,40,62712,47,"Sydney","20:00",8221,173,[1,1,1,1,0,6,5,0,0,0],"Australia","Telstra Stadium","Official International",1,0],
 ["AUS-ENG-2003-11-22-001",17,20,82957,48,"Sydney","20:00",8220,173,[1,0,4,0,0,1,0,4,1,0],"Australia","Telstra Stadium","Final",0,348],
];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [390,1440]){
   const p=await browser.newPage({viewport:{width,height:950}}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   const base=process.env.SITE_URL.replace(/\/?$/,'/');
   for(const [mid,home,away,gate,no,city,ko,wr,page,events,country,stadium,pool,neutral,book] of fixtures){
    await p.goto(new URL('index.html#match='+mid,base).href);
    const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+mid+'.'});
    await drawer.getByText('Match ID: '+mid+'.',{exact:true}).waitFor();
    const panel=drawer.locator('.match-evidence').first();
    await panel.getByText(/scheduled local kick-off/).first().waitFor();
    const text=await panel.innerText();
    assert.ok(text.includes('The Official Souvenir Book, match '+no+', p. '+page+' (PDF page '+(page+2)+')'),mid);
    assert.ok(text.includes('was '+ko),mid);
    assert.ok(text.includes(gate.toLocaleString('en-US')),mid);
    const hrefs=await panel.locator('a').evaluateAll(nodes=>nodes.map(a=>a.href));
    assert.equal(hrefs.length,new Set(hrefs).size,mid);
    assert.ok(hrefs.some(x=>x.endsWith('/rugby/v3/match/'+wr)),mid);
    assert.ok(hrefs.some(x=>x.includes('osmrugbyguide.pdf#page='+(no<=40?'1':'2'))),mid);
    assert.ok(hrefs.some(x=>x.includes('irishrugby.ie/')),mid);
    if(book)assert.ok(text.includes('p. '+book+' (PDF page '+(book+18)+')'),mid);
    if(no>40)assert.ok(hrefs.some(x=>x.includes('the-independent.com/')),mid);
    if([3,9,24,26,30].includes(no))assert.match(text,/separate conversion attempt/);
    if(no===1)assert.match(text,/11:30 UK time/);
    if(no===8)assert.match(text,/on 12 October/);
    if(no===16){assert.match(text,/49,922/);assert.match(text,/provisionally/);}
    if(no===26)assert.match(text,/22 tries/);
    if(no===47)assert.match(text,/third-place play-off/);
    if(no===48)assert.match(text,/extra time/);
    const f=await p.evaluate(id=>{
     const d=RUGBY_DATA,index=d.rows.findIndex(r=>r[d.fields.indexOf('match_id')]===id),row=d.rows[index];
     const f=Object.fromEntries(d.fields.map((k,i)=>[k,row[i]]));
     for(const k of ['stadium','city','country','match_type','competition'])f[k]=d.lookups[k][f[k]];
     f.breakdown=d.breakdowns[String(index)];return f;
    },mid);
    assert.deepEqual([f.home_score,f.away_score,f.neutral,f.attendance,f.city,f.country,f.match_type],[home,away,neutral,gate,city,country,pool],mid);
    assert.equal(f.stadium,stadium);
    assert.equal(f.competition,'2003 Rugby World Cup');
    assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(i=>f.breakdown[i]),events);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   }
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('PASS 48 World Cup 2003 matches at 390 and 1440px. Local schedules, book pages, disputed attendance and ledgers checked.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

