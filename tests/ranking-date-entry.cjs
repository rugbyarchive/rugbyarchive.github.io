const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.SITE_URL;
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true}),results=[];
  try{
    for(const width of [320,390,1440]){
      for(const src of ['archive','world']){
        const p=await browser.newPage({viewport:{width,height:915},locale:'en-US',isMobile:width<700,hasTouch:width<700});
        p.setDefaultTimeout(21000);
        const errors=[];
        p.on('pageerror',e=>errors.push(e.message));
        await p.route(/cloudflareinsights|formspree/,r=>r.abort());
        await p.goto(base+'rankings.html#source='+src+'&date=2023-10-22&unit='+(src==='archive'?'match':'snapshot'));
        await p.waitForFunction(s=>window.__TM?.state().source===s,src);
        const date=p.locator('#datebox'),notice=p.locator('#ranking-date-notice');
        if(!await date.isVisible())await p.locator('#time-travel-toggle').click();
        await p.evaluate(()=>document.fonts.ready);
        const snap=()=>p.evaluate(()=>{
          const box=document.getElementById('datebox'),msg=document.getElementById('ranking-date-notice');
          return {value:box.value,description:box.getAttribute('aria-describedby'),focus:document.activeElement.id,
            day:window.__TM.state().day,hash:location.hash,title:document.getElementById('asat-date').textContent,
            message:msg.hidden?'':msg.textContent,
            inside:msg.hidden||msg.getBoundingClientRect().right<=innerWidth+1&&msg.scrollWidth<=msg.clientWidth+1};
        });
        const start=await snap();
        const enterYear=async digits=>{
          await date.focus();
          await p.keyboard.press('ArrowRight');
          await p.keyboard.press('ArrowRight');
          await p.keyboard.type(digits);
        };
        await enterYear('2');
        const first=await snap();
        assert.equal(first.value,'0002-10-22');
        assert.equal(first.hash,start.hash);
        assert.equal(first.day,start.day);
        assert.equal(first.message,'');
        await p.keyboard.type('019');
        const typed=await snap();
        assert.equal(typed.value,'2019-10-22');
        assert.equal(typed.title,'22 October 2019');
        assert.equal(typed.focus,'datebox');
        assert.equal(typed.message,'');
        assert(typed.hash.includes('date=2019-10-22'));
        await p.keyboard.press('Tab');
        assert.equal((await snap()).hash,typed.hash);
        const rejected=[];
        for(const [action,value] of [['Tab',''],['Enter','1871-03-26'],['Tab','2100-01-01'],['Tab','partial']]){
          if(value==='partial'){
            await date.focus();
            await p.keyboard.press('ArrowLeft');
            await p.keyboard.press('Delete');
          }else{
            await date.focus();await date.fill(value);
          }
          const edit=await snap();
          assert.equal(edit.hash,typed.hash);
          assert.equal(edit.day,typed.day);
          assert.equal(edit.message,'');
          if(value==='partial'){
            assert.equal(edit.value,'');
            assert(await date.evaluate(d=>d.validity.badInput));
          }
          await p.keyboard.press(action);
          // Tab can move between segments before leaving the native date field.
          if(action==='Tab'){
            for(let i=0;i<3&&(await snap()).focus==='datebox';i++)await p.keyboard.press('Tab');
            assert.notEqual((await snap()).focus,'datebox');
          }
          const after=await snap();
          assert.equal(after.value,typed.value);
          assert.equal(after.title,typed.title);
          assert.equal(after.hash,typed.hash);
          assert.equal(after.description,'ranking-date-notice');
          assert.equal(await notice.getAttribute('role'),'alert');
          assert(after.message.includes(src==='world'?'6 October 2003':'27 March 1871'));
          assert(after.message.includes(typed.title)&&after.inside);
          assert.equal(await p.locator('#ranking-link-notice:visible').count(),0);
          if(action==='Enter')assert.equal(after.focus,'datebox');
          rejected.push({action,value,after});
        }
        await date.fill('2020-02-29');
        const valid=await snap();
        assert.equal(valid.description,null);
        assert.equal(valid.message,'');
        assert.equal(valid.title,'29 February 2020');
        const min=await date.getAttribute('min'),max=await date.getAttribute('max');
        for(const edge of [min,max]){
          await date.fill(edge);
          assert.equal((await snap()).value,edge);
          assert.equal((await snap()).message,'');
          assert((await snap()).hash.includes('date='+edge));
        }
        assert.deepEqual(errors,[]);
        results.push({width,src,start,first,typed,rejected,valid,min,max});
        console.log('PASS keyboard year, invalid dates, leap day and limits',width,src);
        await p.close();
      }
    }
    if(process.env.DATE_CHECKS)fs.writeFileSync(process.env.DATE_CHECKS,JSON.stringify(results,null,2));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
