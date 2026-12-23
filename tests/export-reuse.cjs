const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try {
    for(const width of [1440,390,320]){
      for(const theme of ['terminal','light']){
      const page=await browser.newPage({viewport:{width,height:860}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/,r=>r.abort());
        await page.addInitScript(value=>localStorage.setItem('rugby-theme',value),theme);
        for(const file of ['index','rankings','scoring','head-to-head']){
          await page.goto(process.env.SITE_URL+file+'.html');
          await page.waitForFunction(()=>document.readyState==='complete');
          if((await page.locator('html').getAttribute('data-theme'))!==theme)await page.locator('button[data-theme="'+theme+'"]').first().click();
          const button=page.locator('#export'), link=page.locator('a.export-help');
          const summary=page.locator('details:not([open])').filter({has:button}).locator('> summary').first();
          if(await summary.count())await summary.click();
          await button.waitFor({state:'visible'});
          await link.waitFor({state:'visible'});
          assert.equal(await button.getAttribute('aria-describedby'),'export-reuse');
          assert.equal(await link.locator('#export-reuse').innerText(),'Credit required · limits apply');
          assert.equal(await link.getAttribute('href'),'about.html#printing');
          assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
          if(await button.isEnabled()){
            await button.focus();
            await page.keyboard.press('Tab');
            assert(await link.evaluate(n=>n===document.activeElement));
          }else await link.focus();
          assert(await link.evaluate(n=>n.getBoundingClientRect().height>=44 && n.scrollWidth<=n.clientWidth+1));
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),file+' '+width);
          if(file==='index'){
            await page.keyboard.press('Enter');
            await page.waitForURL('**/about.html#printing');
            assert(await page.locator('#printing #reuse').isVisible());
            const terms=await page.locator('#printing').innerText();
            assert.match(terms,/including monetised work/);
            assert.match(terms,/World Rugby rankings, photographs, logos and quoted source text/);
            assert.equal(await page.locator('#credit-line').innerText(), "Source: Nuck's Rugby Archive, rugbyarchive.github.io");
            const downloads = page.locator('#download a[download]');
            assert.equal(await downloads.count(), 2);
            for (const [file, context] of [['archive.csv', 'download-context'], ['match-notes.csv', 'notes-scope']]) {
              const link = page.locator('#download a[href="data/' + file + '"][download]');
              assert(await link.isVisible());
              assert.equal(await link.getAttribute('aria-describedby'), 'download-reuse ' + context);
              assert(await link.evaluate(n => !!(document.querySelector('#download-reuse').compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)));
              assert(await link.evaluate(n => n.getBoundingClientRect().height >= 44));
            }
            assert.match(await page.locator('#feedback').innerText(),/Formspree/);
            assert.equal(await page.locator('#printing a').filter({hasText:'Ask permission'}).getAttribute('href'),'report.html?general=1');
            assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
          }
        }
        console.log('PASS reuse and feedback links',width,theme);
      assert.deepEqual(errors,[]);
      await page.close();
      }
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
