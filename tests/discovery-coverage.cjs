// Static team and rivalry pages share the archive's live, date-aware coverage rules.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const base=process.env.SITE_URL;
(async()=>{
  const html=fs.readFileSync(path.join(root,'data/archive-data.js'),'utf8');
  const data=JSON.parse(html.slice(html.indexOf('=')+1).replace(/;\s*$/,''));
  const fields=Object.fromEntries(data.fields.map((key,i)=>[key,i]));
  global.window={};
  require('../assets/match-reviews.js');
  const side=k=>r=>data.lookups.teams[r[fields[k]]];
  const rules=window.RUGBY_MATCH_REVIEWS.bind(data,fields,side('home'),side('away'));
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const request=await browser.newContext({javaScriptEnabled:false});
    const affected=[];
    for (const dir of ['team','rivalry']) {
      for (const file of fs.readdirSync(path.join(root,dir)).filter(n=>n.endsWith('.html'))) {
        const url=dir+'/'+file;
        const page=await request.newPage();
        const response=await page.goto(base+url,{waitUntil:'domcontentloaded'});
        assert.equal(response.status(),200);
        const scope=new URLSearchParams((await page.locator('main a.ghostbtn').first().getAttribute('href')).split('#')[1]);
        const pair=['team','a','b'].map(k=>scope.get(k)).filter(Boolean);
        assert.equal(pair.length,dir==='team'?1:2);
        const flags=rules.coverage(pair,null,null);
        const notices=page.locator('.discovery-coverage');
        assert.equal(await notices.count(),flags.length,url);
        for(const [i,gap]of flags.entries()){
          const line=notices.nth(i);
          assert((await line.innerText()).includes(gap.text));
          const link=line.locator('a'), target=new URL('about.html#'+gap.target,base).href;
          assert.equal(await link.getAttribute('href'),'about.html#'+gap.target);
          assert.equal(await link.innerText(),gap.label);
          await link.focus();
          assert(await link.evaluate(el=>el===document.activeElement));
          await link.click();
          await page.waitForURL(target);
          assert.equal(await page.locator('#'+gap.target).count(),1);
          await page.goBack();
        }
        if(flags.length)affected.push(url);
        await page.close();
      }
    }
    await request.close();
    console.log('PASS no-script pages and links',affected.join(', '));
    for(const width of [1440,390,320]){
      const page=await browser.newPage({viewport:{width,height:850},isMobile:width<700,hasTouch:width<700});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/,r=>r.abort());
      await page.addInitScript(()=>localStorage.setItem('rugby-theme',location.search.endsWith('light')?'light':'terminal'));
      for(const theme of ['terminal','light']){
        for(const name of affected){
          await page.goto(base+name+'?gap='+theme);
          await page.evaluate(()=>document.fonts.ready);
          assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
          const link=page.locator('.discovery-coverage a').first();
          await link.focus();
          assert(await link.evaluate(el=>el===document.activeElement));
          for(const scale of [1,2]){
            if(scale===2)await page.addStyleTag({content:'.discovery-coverage, .discovery-coverage a {font-size: 32px !important;}'});
            assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
            assert(await link.evaluate(a=>[...a.getClientRects()].every(r=>r.left>=-1&&r.right<=innerWidth+1)));
          }
        }
        console.log('PASS',width,theme,'focus, enlarged text and layout');
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
