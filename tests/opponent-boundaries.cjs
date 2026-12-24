// First and last meeting dates must carry the same uncertainty on screen and in CSV.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const before = !!process.env.OBSERVE_MISSING_MARKERS;
const teams = ['Portugal','Bermuda','Scotland','Ireland','New Zealand','British & Irish Lions'];
(async () => {
  const b = await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const width of [390,1440,320,800]) {
      const p=await b.newPage({viewport:{width,height:880},isMobile:width<701,hasTouch:width<701});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.addInitScript(t=>localStorage.setItem('rugby-theme',t), width===390||width===800?'light':'terminal');
      await p.route(/cloudflareinsights|formspree/,r=>r.abort());
      await p.goto(new URL('head-to-head.html#a=Portugal',process.env.SITE_URL).href);
      await p.waitForFunction(()=>window.__H2H);
      await p.evaluate(()=>document.fonts.ready);
      let total=0, marked=0, pairs=0, observed=0;
      for (const a of teams) {
        await p.evaluate(a=>__H2H.set({a,b:'',mode:'meetings',find:'',testsOnly:false}),a);
        const [d] = await Promise.all([p.waitForEvent('download'),p.evaluate(()=>document.getElementById('export').click())]);
        const lines=fs.readFileSync(await d.path(),'utf8').split(/\r?\n/);
        const start=lines.findIndex(l=>l.includes('First date uncertain,Last date uncertain'));
        assert(start>=0,'Missing first and last meeting flags');
        const expected=lines.slice(start+1).filter(l=>/,(TRUE|FALSE),(TRUE|FALSE)$/.test(l)).map(l=>l.split(',').slice(-2).map(v=>v==='TRUE'));
        if(a==='Portugal')assert(lines.some(l=>/^Wales,.*1994-05-17,2023-09-16,0,FALSE,FALSE$/.test(l)));
        if(a==='Bermuda')assert(lines.some(l=>/^Martinique,.*1994-05-16,1,FALSE,TRUE$/.test(l)));
        const result=await p.evaluate(()=>{
          const rows=Array.from(document.querySelectorAll('#oppbody .trow, #oppbody .mobile-opponent'));
          let clipped=0;
          const flags=rows.map(row=>{
            const phone=row.matches('.mobile-opponent');
            const dates=phone?[row.querySelector('p:last-of-type')]:Array.from(row.querySelectorAll('.date'));
            for(const date of dates){
              if(date.scrollWidth>date.clientWidth+1)clipped++;
              for(const m of date.querySelectorAll('.date-uncertain')){
                const box=m.getBoundingClientRect();
                if(!box.width||box.right>date.getBoundingClientRect().right+1||m.getAttribute('aria-label')!=='Date uncertain')clipped++;
              }
            }
            if(phone){
              const parts=dates[0].innerHTML.split('<br>');
              return parts.map(v=>v.includes('date-uncertain'));
            }
            return dates.map(c=>!!c.querySelector('.date-uncertain'));
          });
          return {flags,clipped,pageOverflow:Math.max(0,document.documentElement.scrollWidth-innerWidth)};
        });
        assert.equal(result.flags.length,expected.length,a);
        assert.equal(result.clipped,0,a+' '+width+' clipped dates');
        assert(result.pageOverflow<=1,a+' overflow');
        total+=expected.length;
        pairs+=expected.filter(x=>x.some(Boolean)).length;
        marked+=expected.flat().filter(Boolean).length;
        observed+=result.flags.flat().filter(Boolean).length;
        if(!before)assert.deepEqual(result.flags,expected,a);
      }
      assert(total>=464&&pairs>=22&&marked>=pairs);
      assert.equal(observed,before?0:marked);
      assert.deepEqual(errors,[]);
      console.log(before?'BASELINE':'PASS',width,total,'opponents',pairs,'affected pairs',observed,'of',marked,'date flags');
      await p.close();
    }
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
