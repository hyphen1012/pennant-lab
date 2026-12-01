// Stage 2: focused reversible UI action checks. Test-only response, no game code changes.
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const base='http://127.0.0.1:8765/',source=fs.readFileSync('index.html','utf8');
const sourceBlob=crypto.createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex');
assert.equal(sourceBlob,'1e6587c522f0c14eff08cf71b0b7489eb3d8b6b8');
const guardFrom="const players=game.players.filter(p=>p.teamId>=0 && (ui.statsScope==='all'||(ui.statsScope==='mine'?p.teamId===game.selectedId:getTeam(p.teamId).league===ui.statsScope)));",guardTo="const players=game.players.filter(p=>p.teamId>=0 && !!getTeam(p.teamId) && (ui.statsScope==='all'||(ui.statsScope==='mine'?p.teamId===game.selectedId:getTeam(p.teamId).league===ui.statsScope)));";
assert.equal(source.split(guardFrom).length,2);
const testSource=source.replace(guardFrom,guardTo);
const marker="  const appRoot=document.querySelector('#app');";
assert.equal(source.split(marker).length,2);
const fixture=String.raw`
window.__ops152={
 seed:()=>{game.pendingCeremonyIntro=null;game.ceremonyStage=null;game.pendingReview=null;game.pendingMonth=null;game.pendingEvent=null;game.reportIntroPending=false;game.calendarFlow=null;game.offseasonDesk=null;game.pendingDraftReveal=null;game.financeCrisis=null;game.pendingRareIds=[];game.pendingMilestoneIds=[];ui.page='game';ui.tab='hq';ui.playerDetail=null;ui.detail=null;ui.confirm=null;ui.rosterMode='players';ui.recordSub='career';ui.businessSub='finance';repairTeam(myTeam());render();},
 statsAudit:()=>{const scope=ui.statsScope,mode=ui.statsMode,eligible=game.players.filter(p=>p.teamId>=0&&!!getTeam(p.teamId)&&(scope==='all'||(scope==='mine'?p.teamId===game.selectedId:getTeam(p.teamId).league===scope))&&(mode==='bat'?!isPitch(p):isPitch(p)));return {scope,mode,expected:Math.min(30,eligible.length),actual:document.querySelectorAll('main table.data-table tbody tr').length,unresolved:game.players.filter(p=>p.teamId>=0&&!getTeam(p.teamId)).length};},
 state:()=>({tab:ui.tab,rosterMode:ui.rosterMode,playerDetail:ui.playerDetail,detailTab:ui.playerDetailTab,recordSub:ui.recordSub,careerStatus:ui.careerStatus,careerMode:ui.careerMode,bookMode:ui.bookMode,bookScope:ui.bookScope,legacyFilter:ui.legacyFilter,farmSub:ui.farmSub,farmFilter:ui.farmFilter,farmMode:ui.farmMode,businessSub:ui.businessSub,careerPage:ui.careerPage||0,farmAllowed:farmUIAllowed(),busy:ui.busy,storageFailure:!!storageFailure}),
 invariant:()=>({year:game.year,day:game.day,calendarIndex:game.calendarIndex,selected:game.selectedId,cash:myTeam().cash,club:myTeam().name,players:own(myTeam()).map(p=>p.id).sort((a,b)=>a-b),lineup:myTeam().lineup.slice(),rotation:myTeam().rotation.slice(),fielding:{...myTeam().fieldingRoles}})
};
`;
const report={schema:'OPS157_REVERSIBLE_EXTENDED',source_blob:sourceBlob,scope:'Test-response-only team membership guard; isolated browser slots, real UI clicks, no shipping HTML change or physical-device verification',head:process.env.GITHUB_SHA||null,run_id:process.env.GITHUB_RUN_ID||null,patch_applied_to_shipping_html:false,stats_checks:[],rows:[],errors:[],all_user_paths_verified:false,real_devices_verified:false};
const dir='test-results/browser';fs.mkdirSync(dir,{recursive:true});
const write=()=>fs.writeFileSync(dir+'/ops157.json',JSON.stringify(report,null,2));
const sel=(a,k,v)=>'[data-action="'+a+'"]'+(k?'[data-'+k+'="'+v+'"]':'');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const width of [320,360,430]){
   const context=await browser.newContext({viewport:{width,height:850},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
   const page=await context.newPage();const errors=[];let baseline=null;
   page.on('pageerror',e=>errors.push(String(e.message)));
   await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!=='http://127.0.0.1:8765'||u.pathname.endsWith('.mp4'))return route.abort();
    if(u.pathname==='/'&&route.request().isNavigationRequest())return route.fulfill({contentType:'text/html; charset=utf-8',body:testSource.replace(marker,fixture+'\n'+marker)});
    return route.continue();
   });
   const state=()=>page.evaluate(()=>window.__ops152.state());
   const invariant=()=>page.evaluate(()=>window.__ops152.invariant());
   const click=async(a,k,v)=>page.locator(sel(a,k,v)).first().click({timeout:8000});
   const eq=async(k,v)=>{const q=await state();assert.equal(q[k],v,k);assert.equal(q.storageFailure,false);};
   const step=async(name,fn)=>{
    const start=Date.now(),before=errors.length;
    try{
     await fn();
     const dims=await page.evaluate(()=>({inner:innerWidth,scroll:document.documentElement.scrollWidth,text:document.querySelector('#app')?.innerText?.length||0}));
     assert.equal(dims.inner,width,'viewport width');
     assert.ok(dims.text>0,'blank screen');
     assert.ok(dims.scroll<=dims.inner+2,'horizontal overflow');
     assert.deepEqual(errors.slice(before),[],'browser errors');
     if(baseline)assert.deepEqual(await invariant(),baseline,'reversible UI operation mutated core game state');
     report.rows.push({width,name,passed:true,ms:Date.now()-start,...dims});
    }catch(e){report.rows.push({width,name,passed:false,ms:Date.now()-start});report.errors.push({width,name,message:String(e.message).slice(0,1000)});}
    write();
   };
   try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!document.body.classList.contains('official-startup-active'),{},{timeout:25000});
    await click('launch-start');await click('new-slot','slot','1');await click('finish-setup');await click('report-intro-skip');
    await page.evaluate(()=>window.__ops152.seed());
    baseline=await invariant();
    await step('roster-players',async()=>{await click('tab','tab','roster');await click('roster-mode','mode','players');await eq('rosterMode','players');});
    await step('player-detail-tabs-close',async()=>{const el=page.locator(sel('player-detail')).first();const id=Number(await el.getAttribute('data-id'));assert.ok(Number.isInteger(id)&&id>0);await el.click({timeout:8000});await eq('playerDetail',id);for(const v of ['growth','stats','memo','abilities']){await click('detail-tab','sub',v);await eq('detailTab',v);}await click('close-player');await eq('playerDetail',null);});
    await step('farm-registration-filters',async()=>{await click('tab','tab','roster');await click('roster-mode','mode','farm');await eq('rosterMode','farm');await eq('farmAllowed',true);await click('farm-sub','value','manage');await eq('farmSub','manage');for(const v of ['first','farm']){await click('farm-filter','value',v);await eq('farmFilter',v);}});
    await step('farm-statistics-tabs',async()=>{await click('farm-sub','value','stats');await eq('farmSub','stats');for(const v of ['pitch','bat']){await click('farm-stats-mode','value',v);await eq('farmMode',v);}});
    await step('farm-schedule-facilities-reports',async()=>{for(const v of ['schedule','facilities','reports','manage']){await click('farm-sub','value',v);await eq('farmSub',v);}});
    await step('career-filters',async()=>{await click('tab','tab','records');await click('record-sub','sub','career');await eq('recordSub','career');for(const v of ['retired','active']){await page.locator(sel('career-filter','kind','status')+'[data-value="'+v+'"]').click({timeout:8000});await eq('careerStatus',v);}for(const v of ['pitch','bat']){await page.locator(sel('career-filter','kind','type')+'[data-value="'+v+'"]').count().then(async n=>{if(n)await page.locator(sel('career-filter','kind','type')+'[data-value="'+v+'"]').click();else await page.locator(sel('career-filter','value',v)).click({timeout:8000});});await eq('careerMode',v);}});
    await step('record-book-modes',async()=>{await click('record-sub','sub','recordbook');await eq('recordSub','recordbook');for(const v of ['season','awards','feats','career']){await click('book-mode','mode',v);await eq('bookMode',v);}});
    await step('record-book-scope',async()=>{for(const v of ['E','W','all']){await page.locator('select[data-change="book-scope"]').selectOption(v,{timeout:8000});await eq('bookScope',v);}});
    await step('legacy-filters',async()=>{await click('record-sub','sub','legacy');await eq('recordSub','legacy');const b=page.locator(sel('legacy-filter','kind','tier')+'[data-value="hall"]');if(await b.count())await b.click();else await page.locator(sel('legacy-filter','value','hall')).first().click({timeout:8000});await eq('legacyFilter','hall');await page.locator(sel('legacy-filter','value','all')).first().click({timeout:8000});await eq('legacyFilter','all');});
    await step('record-navigation',async()=>{for(const v of ['draft','decade','archive','calendar','news','stats']){await click('record-sub','sub',v);await eq('recordSub',v);}for(const mode of ['bat','pitch']){await click('stats-mode','mode',mode);for(const scope of ['all','mine','E','W']){await page.locator('select[data-change="stats-scope"]').selectOption(scope,{timeout:8000});const m=await page.evaluate(()=>window.__ops152.statsAudit());assert.equal(m.mode,mode);assert.equal(m.scope,scope);assert.equal(m.actual,m.expected,'ranking row count');assert.ok(m.unresolved>0,'invalid membership case must be exercised');report.stats_checks.push({width,...m,passed:true});}}});
    await step('club-settings-cancel',async()=>{await click('tab','tab','business');await click('business-sub','sub','club');await eq('businessSub','club');await click('club-settings-cancel');await eq('businessSub','finance');});
    await step('career-pager-roundtrip',async()=>{
      await click('tab','tab','records');await click('record-sub','sub','career');
      await page.locator(sel('career-filter','kind','status')+'[data-value="active"]').click({timeout:8000});
      await eq('careerPage',0);await click('career-page','step','1');await eq('careerPage',1);
      await click('career-page','step','-1');await eq('careerPage',0);
    });
    await step('campus-detail-cancel',async()=>{
      await click('tab','tab','business');await click('business-sub','sub','facilities');await eq('businessSub','facilities');
      await page.locator('.campus-pin[data-action="campus-select"][data-value="training"]').first().click({timeout:8000});
      const d=page.locator('.campus-detail-dialog');await d.waitFor({state:'visible'});
      await d.locator('[data-campus-detail-close]').click();assert.equal(await d.count(),0);
    });
    await step('campus-upgrade-cancel',async()=>{
      await click('tab','tab','business');await click('business-sub','sub','facilities');
      await page.locator('.campus-pin[data-action="campus-select"][data-value="training"]').first().click({timeout:8000});
      const d=page.locator('.campus-detail-dialog');await d.waitFor({state:'visible'});
      await d.locator('[data-action="infra-upgrade"]:not([disabled])').first().click({timeout:8000});
      const c=page.locator('.campus-confirm:not(.campus-detail-dialog)');await c.waitFor({state:'visible'});
      await c.locator('[data-campus-choice="cancel"]').click();assert.equal(await c.count(),0);
      await d.locator('[data-campus-detail-close]').click();assert.equal(await d.count(),0);
    });
    await step('stadium-price-and-park-cancel',async()=>{
      await click('tab','tab','business');await click('business-sub','sub','stadium');await eq('businessSub','stadium');
      for(const key of ['prices','park']){
        await click('stadium-open','value',key);
        const d=page.locator('.stadium-dialog');await d.waitFor({state:'visible'});
        if(key==='prices')assert.equal(await d.locator('input[type="number"]').count(),5);
        await d.locator('[data-stadium-choice="close"]').click();assert.equal(await d.count(),0);
      }
    });
    await step('order-selection-cancel',async()=>{
      await click('tab','tab','roster');await click('roster-mode','mode','lineup');await click('order190-mode','mode','field');
      await click('order190-role','role','DH');await page.locator('.order-candidate').first().waitFor({state:'visible'});
      await click('order190-exchange');await click('order190-clear');
      assert.equal(await page.locator('.order-candidate').count(),0);
    });
    if(errors.length)report.errors.push({width,name:'all_page_errors',message:errors.join('; ').slice(0,2000)});
   }catch(e){report.errors.push({width,name:'setup',message:String(e.message).slice(0,1000)});}
   finally{await context.close();write();}
  }
 }finally{await browser.close();}
 const expected=48;
 report.expected_rows=expected;report.passed=report.rows.length===expected&&report.rows.every(x=>x.passed)&&report.stats_checks.length===24&&report.errors.length===0;write();
 console.log(JSON.stringify({expected,rows:report.rows.length,passed:report.rows.filter(x=>x.passed).length,errors:report.errors},null,2));
 if(!report.passed)process.exitCode=1;
})().catch(e=>{report.errors.push({name:'fatal',message:String(e.message).slice(0,1000)});write();process.exitCode=1;});
