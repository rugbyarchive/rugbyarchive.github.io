const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
const url=process.env.SITE_URL,prior=false;
const usa={team:'USA',opp:'France',yearFrom:1920,yearTo:1920}, nz={team:'New Zealand',yearFrom:1992,yearTo:1992}, south={team:'South Africa',opp:'South America',yearFrom:1980,yearTo:1980};
const checks=[
 [{...usa,dows:[1]},false], [{...usa,country:'France'},false], [{...usa,city:'Paris'},false], [{...usa,venue:'Twickenham'},false],
 [{...usa,dows:[0]},true],[{...usa,dows:[0,4],country:'Belgium'},true],[{...usa,dateFrom:'1920-09-06'},false],
 [{...nz,dows:[1]},false],[{...nz,dows:[3]},true],[{...nz,country:'Australia'},false],[{...nz,country:'New Zealand'},true],
 [{...south,country:'South Africa',dateFrom:'1980-10-01'},false],[{...south,country:'South Africa',dateTo:'1980-05-31'},true],
 [{...south,country:'Chile',dows:[6]},true],[{...south,country:'Chile',dows:[0]},true],[{...south,country:'Chile',dows:[1]},false],
 [{...south,country:'Uruguay',dateFrom:'1980-10-19'},false],[{...south,country:'Uruguay',dateTo:'1980-10-18'},true],
 [{...nz,venue:'Eden Park',dows:[6]},true],[{...nz,venue:'Eden Park',dows:[3]},false],
 [{...nz,city:'Wellington',dows:[3]},true],[{...nz,city:'Auckland',dateTo:'1992-04-23'},false],
 [{...south,city:'Montevideo',dows:[0]},false],[{...south,city:'Santiago de Chile',dows:[0]},true],
 [{...usa,opp:'Italy'},false],[{...usa,wc:'1'},false]
];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true}),results=[];
 try{
  for(const width of (prior?[390,1440]:[320,390,1440])){
   const p=await browser.newPage({viewport:{width,height:870},isMobile:width<700,hasTouch:width<700});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   for(const theme of (prior?['terminal']:['terminal','light'])){
    await p.addInitScript(()=>localStorage.setItem('rugby-theme',location.search.endsWith('light')?'light':'terminal'));
    await p.goto(url+'index.html?scope59='+theme);
    await p.waitForFunction(()=>!!window.__ARCHIVE);
    assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
    for(const [i,[filter,expected]]of checks.entries()){
     const info=await p.evaluate(f=>{
      __ARCHIVE.reset();const n=__ARCHIVE.setFilters(f).count;
      const state=__ARCHIVE.state();
      for(const [k,v] of Object.entries(f))if(JSON.stringify(v)!==JSON.stringify(state[k]))throw Error('Invalid test input '+k+' '+v+' '+state[k]);
      return {n,hash:location.hash,seen:!document.querySelector('#selection-coverage').hidden};
     },filter);
     if([0,1,4,5,7,8,11,12].includes(i)&&theme==='terminal'&&width!==320&&info.n>0){
      const button=p.locator('#export'),group=p.locator('details:not([open])').filter({has:button});
      if(await group.count())await group.first().locator('summary').first().click();
      await button.waitFor({state:'visible',timeout:5000});
      const [file]=await Promise.all([p.waitForEvent('download',{timeout:9000}),button.click()]);
      info.csv=fs.readFileSync(await file.path(),'utf8').split(/\r?\n/).some(s=>s.includes('Archive coverage'));
      assert.equal(info.csv,info.seen);
     }
     results.push({width,theme,i,expected,...info});
     if(!prior)assert.equal(info.seen,expected,JSON.stringify(filter));
     if([1,4,7,12].includes(i)){
      const charts=p.locator('[data-result-view="charts"]');
      if(await charts.isVisible()&&await charts.isEnabled()){
       await charts.click();assert.equal(await p.locator('#selection-coverage').isVisible(),info.seen);
       await p.locator('[data-result-view="matches"]').click();
      }
     }
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    console.log('PASS',width,theme,'cases',checks.length,'scope mismatches',results.filter(r=>r.width===width&&r.theme===theme&&r.seen!==r.expected).map(r=>r.i));
   }
   assert.deepEqual(errors,[]);await p.close();
  }
 }finally{await browser.close();if(prior)fs.writeFileSync('before-scope59.json',JSON.stringify(results,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1})
