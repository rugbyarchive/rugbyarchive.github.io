const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const root=process.env.SITE_URL,proof=[];
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try {
    for(const width of [390,1440]){
      const p=await browser.newPage({viewport:{width,height:930},isMobile:width<700,hasTouch:width<700});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.setDefaultTimeout(24000);
      await p.route(/cloudflareinsights|formspree/,r=>r.abort());
      const go=async hash=>{
        await p.goto('about:blank');
        await p.goto(root+'index.html#'+hash);
        await p.waitForFunction(()=>!!window.__ARCHIVE);
      };
      const state=()=>p.evaluate(()=>{
        const {venue,city,country}=__ARCHIVE.state();
        return {venue,city,country,count:__ARCHIVE.stats().played,hash:location.hash,notice:document.querySelector('#link-notice').textContent.trim(),overflow:document.documentElement.scrollWidth>innerWidth+1};
      });
      const download=async()=>{
        const [file]=await Promise.all([p.waitForEvent('download'),p.locator('#export').evaluate(el=>el.click())]);
        return fs.readFileSync(await file.path(),'utf8');
      };
      const venue='Estadio Jorge Hirschi',mid='ARG-ENG-2025-07-05-001',older='ARG-AUS-2024-08-31-001';
      const pair='city=Buenos%20Aires&venue='+encodeURIComponent(venue);
      for(const year of [true,false]){
        await go(pair+(year?'&yearFrom=2025&yearTo=2025&country=Argentina':''));
        const item=await state();
        assert.equal(item.venue,venue);assert.equal(item.city,'La Plata');assert.equal(item.count,year?1:2);
        assert(!item.overflow&&item.notice.includes('La Plata'));
        assert.equal(new URLSearchParams(item.hash.slice(1)).get('city'),'La Plata');
        const text=await download();assert(text.includes(mid)&&text.includes('La Plata'));assert.equal(text.includes(older),!year);
        await p.reload();await p.waitForFunction(()=>!!window.__ARCHIVE);
        assert.equal((await state()).count,item.count);
        assert(!(await p.locator('#link-notice').isVisible()));
        proof.push({width,year,item});
      }
      await go('city=Buenos%20Aires');
      const capital=await state();
      assert.equal(capital.city,'Buenos Aires');assert(capital.count>2);
      assert(!(await download()).includes(mid));
      await go(pair+'&country=France');
      assert((await state()).notice.includes('unchanged'));
      await p.close();assert.deepEqual(errors,[]);
    }
  }finally{await browser.close()}
  if(process.env.PLATA_PROOF)fs.writeFileSync(process.env.PLATA_PROOF,JSON.stringify(proof,null,2));
  console.log('La Plata search, legacy links, scope and export passed');
})().catch(e=>{console.error(e);process.exitCode=1});
