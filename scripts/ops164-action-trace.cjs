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
 careerFixture:()=>{const pool=game.players.filter(p=>p.teamId>=0&&!isPitch(p)&&!!getTeam(p.teamId));if(pool.length<35)throw Error('career_fixture_population');const snapshot=pool.slice(0,35).map(p=>({p,stats:p.stats,history:p.seasonHistory}));for(const {p} of snapshot){p.stats={...newStats(false),...p.stats,g:Math.max(1,Number(p.stats?.g)||0)};p.seasonHistory=(p.seasonHistory||[]).filter(r=>r.year!==game.year);}ui.careerPage=0;render();window.__ops152.restoreCareer=()=>{for(const {p,stats,history} of snapshot){p.stats=stats;p.seasonHistory=history;}ui.careerPage=0;render();};return snapshot.length;},
 statsAudit:()=>{const scope=ui.statsScope,mode=ui.statsMode,eligible=game.players.filter(p=>p.teamId>=0&&!!getTeam(p.teamId)&&(scope==='all'||(scope==='mine'?p.teamId===game.selectedId:getTeam(p.teamId).league===scope))&&(mode==='bat'?!isPitch(p):isPitch(p)));return {scope,mode,expected:Math.min(30,eligible.length),actual:document.querySelectorAll('main table.data-table tbody tr').length,unresolved:game.players.filter(p=>p.teamId>=0&&!getTeam(p.teamId)).length};},
 state:()=>({tab:ui.tab,rosterMode:ui.rosterMode,playerDetail:ui.playerDetail,detailTab:ui.playerDetailTab,recordSub:ui.recordSub,careerStatus:ui.careerStatus,careerMode:ui.careerMode,bookMode:ui.bookMode,bookScope:ui.bookScope,legacyFilter:ui.legacyFilter,farmSub:ui.farmSub,farmFilter:ui.farmFilter,farmMode:ui.farmMode,businessSub:ui.businessSub,careerPage:ui.careerPage||0,farmAllowed:farmUIAllowed(),busy:ui.busy,storageFailure:!!storageFailure}),
 invariant:()=>({year:game.year,day:game.day,calendarIndex:game.calendarIndex,selected:game.selectedId,cash:myTeam().cash,club:myTeam().name,players:own(myTeam()).map(p=>p.id).sort((a,b)=>a-b),lineup:myTeam().lineup.slice(),rotation:myTeam().rotation.slice(),fielding:{...myTeam().fieldingRoles}})
};
`;
const report={schema:'OPS164_ACTION_TRACE',source_blob:sourceBlob,scope:'Test-response-only team membership guard; isolated browser slots, real UI clicks, no shipping HTML change or physical-device verification',head:process.env.GITHUB_SHA||null,run_id:process.env.GITHUB_RUN_ID||null,patch_applied_to_shipping_html:false,stats_checks:[],layout_probes:[],setup_trace:[],rows:[],errors:[],all_user_paths_verified:false,real_devices_verified:false};
const dir='test-results/browser';fs.mkdirSync(dir,{recursive:true});
const write=()=>fs.writeFileSync(dir+'/ops164.json',JSON.stringify(report,null,2));
const sel=(a,k,v)=>'[data-action="'+a+'"]'+(k?'[data-'+k+'="'+v+'"]':'');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const width of [320,360,430]){
   const context=await browser.newContext({viewport:{width,height:850},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
   const page=await context.newPage();const errors=[];let baseline=null;
   await page.addInitScript(()=>{const rows=[];Object.defineProperty(window,'__ops164Trace',{value:rows});const keys=['action','change','campusDetailClose','campusChoice','stadiumChoice'];for(const type of ['click','change'])window.addEventListener(type,e=>{if(!e.isTrusted)return;const el=e.target instanceof Element?e.target.closest('[data-action],[data-change],[data-campus-detail-close],[data-campus-choice],[data-stadium-choice]'):null;if(!el)return;const key=keys.find(k=>Object.hasOwn(el.dataset,k));if(!key)return;const token=el.dataset[key]||'(present)';if(/^[a-zA-Z0-9_().-]{1,100}$/.test(token)&&rows.length<1000)rows.push({type,key,token});},true);});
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
   // selectOption dispatches synthetic change events. Use real keyboard input;
   // fail closed if the browser cannot perform the requested native selection.
   const keyboardSelect=async(key,target)=>{
     const loc=page.locator('select[data-change="'+key+'"]');
     const choices=await loc.evaluate(el=>Array.from(el.options).filter(o=>!o.disabled).map(o=>o.value));
     assert.ok(choices.includes(target),'unknown option');
     for(let tries=0;tries<choices.length+1;tries++){
       const current=await loc.inputValue();if(current===target)return;
       const from=choices.indexOf(current),to=choices.indexOf(target);assert.ok(from>=0,'unknown current option');
       const offset=await page.evaluate(()=>window.__ops164Trace.length);
       await loc.press(to>from?'ArrowDown':'ArrowUp',{timeout:8000});
       const next=await loc.inputValue();assert.notEqual(next,current,'native keyboard selection failed');
       const events=await page.evaluate(n=>window.__ops164Trace.slice(n),offset);
       assert.ok(events.some(e=>e.type==='change'&&e.key==='change'&&e.token===key),'no trusted select change');
     }
     assert.equal(await loc.inputValue(),target,'native selection target');
   };
   const step=async(name,fn)=>{
    const start=Date.now(),before=errors.length,offset=await page.evaluate(()=>window.__ops164Trace.length);
    try{
     await fn();
     const dims=await page.evaluate(()=>({inner:innerWidth,scroll:document.documentElement.scrollWidth,text:document.querySelector('#app')?.innerText?.length||0}));
     assert.equal(dims.inner,width,'viewport width');
     assert.ok(dims.text>0,'blank screen');
     assert.ok(dims.scroll<=dims.inner+2,'horizontal overflow');
     assert.deepEqual(errors.slice(before),[],'browser errors');
     if(baseline)assert.deepEqual(await invariant(),baseline,'reversible UI operation mutated core game state');
     const trace=await page.evaluate(n=>window.__ops164Trace.slice(n),offset);assert.ok(trace.length>0,'no trusted control event');report.rows.push({width,name,passed:true,ms:Date.now()-start,...dims,trace});
    }catch(e){report.rows.push({width,name,passed:false,ms:Date.now()-start,trace:await page.evaluate(n=>window.__ops164Trace.slice(n),offset)});report.errors.push({width,name,message:String(e.message).slice(0,1000)});}
    write();
   };
   try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!document.body.classList.contains('official-startup-active'),{},{timeout:25000});
    await click('launch-start');await click('launch-back');await page.locator(sel('launch-start')).waitFor({state:'visible'});await click('launch-start');await click('new-slot','slot','1');await click('finish-setup');await click('report-intro-skip');
    await page.evaluate(()=>window.__ops152.seed());
    baseline=await invariant();report.setup_trace.push({width,trace:await page.evaluate(()=>window.__ops164Trace.slice())});
    await step('roster-players',async()=>{await click('tab','tab','roster');await click('roster-mode','mode','players');await eq('rosterMode','players');});
    await step('player-detail-tabs-close',async()=>{const el=page.locator(sel('player-detail')).first();const id=Number(await el.getAttribute('data-id'));assert.ok(Number.isInteger(id)&&id>0);await el.click({timeout:8000});await eq('playerDetail',id);for(const v of ['growth','stats','memo','abilities']){await click('detail-tab','sub',v);await eq('detailTab',v);}await click('close-player');await eq('playerDetail',null);});
    await step('farm-registration-filters',async()=>{await click('tab','tab','roster');await click('roster-mode','mode','farm');await eq('rosterMode','farm');await eq('farmAllowed',true);await click('farm-sub','value','manage');await eq('farmSub','manage');for(const v of ['first','farm']){await click('farm-filter','value',v);await eq('farmFilter',v);}});
    await step('farm-statistics-tabs',async()=>{await click('farm-sub','value','stats');await eq('farmSub','stats');for(const v of ['pitch','bat']){await click('farm-stats-mode','value',v);await eq('farmMode',v);}});
    await step('farm-schedule-facilities-reports',async()=>{for(const v of ['schedule','facilities','reports','manage']){await click('farm-sub','value',v);await eq('farmSub',v);}});
    await step('career-filters',async()=>{await click('tab','tab','records');await click('record-sub','sub','career');await eq('recordSub','career');for(const v of ['retired','active']){await page.locator(sel('career-filter','kind','status')+'[data-value="'+v+'"]').click({timeout:8000});await eq('careerStatus',v);}for(const v of ['pitch','bat']){await page.locator(sel('career-filter','kind','type')+'[data-value="'+v+'"]').count().then(async n=>{if(n)await page.locator(sel('career-filter','kind','type')+'[data-value="'+v+'"]').click();else await page.locator(sel('career-filter','value',v)).click({timeout:8000});});await eq('careerMode',v);}});
    await step('record-book-modes',async()=>{await click('record-sub','sub','recordbook');await eq('recordSub','recordbook');for(const v of ['season','awards','feats','career']){await click('book-mode','mode',v);await eq('bookMode',v);}});
    await step('record-book-scope',async()=>{for(const v of ['E','W','all']){await keyboardSelect('book-scope',v);await eq('bookScope',v);}});
    await step('legacy-filters',async()=>{await click('record-sub','sub','legacy');await eq('recordSub','legacy');const b=page.locator(sel('legacy-filter','kind','tier')+'[data-value="hall"]');if(await b.count())await b.click();else await page.locator(sel('legacy-filter','value','hall')).first().click({timeout:8000});await eq('legacyFilter','hall');await page.locator(sel('legacy-filter','value','all')).first().click({timeout:8000});await eq('legacyFilter','all');});
    await step('record-navigation',async()=>{for(const v of ['draft','decade','archive','calendar','news','stats']){await click('record-sub','sub',v);await eq('recordSub',v);}for(const mode of ['bat','pitch']){await click('stats-mode','mode',mode);for(const scope of ['all','mine','E','W']){await keyboardSelect('stats-scope',scope);const m=await page.evaluate(()=>window.__ops152.statsAudit());assert.equal(m.mode,mode);assert.equal(m.scope,scope);assert.equal(m.actual,m.expected,'ranking row count');assert.ok(m.unresolved>0,'invalid membership case must be exercised');report.stats_checks.push({width,...m,passed:true});}}});
    await step('club-settings-cancel',async()=>{await click('tab','tab','business');await click('business-sub','sub','club');await eq('businessSub','club');await click('club-settings-cancel');await eq('businessSub','finance');});
    await step('career-pager-roundtrip',async()=>{
      await click('tab','tab','records');await click('record-sub','sub','career');
      await page.locator(sel('career-filter','kind','status')+'[data-value="active"]').click({timeout:8000});
      await page.locator(sel('career-filter','kind','mode')+'[data-value="bat"]').click({timeout:8000});
      const prev=page.locator(sel('career-page','step','-1')),next=page.locator(sel('career-page','step','1'));
      await eq('careerPage',0);assert.equal(await prev.isDisabled(),true);
      const initialRows=await page.locator('.career-person').count(),initialNextDisabled=await next.isDisabled();
      if(initialRows<30)assert.equal(initialNextDisabled,true,'short first page must disable next');
      const n=await page.evaluate(()=>window.__ops152.careerFixture());assert.equal(n,35);
      try{
        assert.equal(await page.locator('.career-person').count(),30);
        assert.equal(await next.isEnabled(),true);
        const before=await page.locator('.career-person').first().getAttribute('data-id');
        await next.click({timeout:8000});await eq('careerPage',1);
        assert.ok(await page.locator('.career-person').count()>0);assert.notEqual(await page.locator('.career-person').first().getAttribute('data-id'),before);
        await prev.click({timeout:8000});await eq('careerPage',0);
        assert.equal(await page.locator('.career-person').first().getAttribute('data-id'),before);
      }finally{await page.evaluate(()=>window.__ops152.restoreCareer());}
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
    await step('stadium-food-goods-cancel',async()=>{
      await click('tab','tab','business');await click('business-sub','sub','stadium');await eq('businessSub','stadium');
      for(const k of ['food','goods']){await click('stadium-open','value',k);const d=page.locator('.stadium-dialog');await d.waitFor({state:'visible'});assert.equal(await d.locator('[data-stadium-choice="up"]').count(),1);assert.equal(await d.locator('[data-stadium-choice="down"]').count(),1);await d.locator('[data-stadium-choice="close"]').click();assert.equal(await d.count(),0);}
    });
    await step('stadium-invalid-price-cancel',async()=>{
      await click('stadium-open','value','prices');const d=page.locator('.stadium-dialog');await d.waitFor({state:'visible'});const fields=d.locator('input[type="number"]');assert.equal(await fields.count(),5);
      const old=await fields.first().inputValue();assert.equal(await fields.first().isEnabled(),true);
      await fields.first().fill('499');await d.locator('[data-stadium-choice="prices"]').click();assert.equal(await d.count(),1);assert.ok(!(await d.locator('[data-stadium-choice="prices"]').innerText()).includes('最終確認'));
      await d.locator('[data-stadium-choice="close"]').click();await click('stadium-open','value','prices');await d.waitFor({state:'visible'});assert.equal(await d.locator('input[type="number"]').first().inputValue(),old);await d.locator('[data-stadium-choice="close"]').click();
    });
    await step('order-selection-cancel',async()=>{
      await click('tab','tab','roster');await click('roster-mode','mode','lineup');await click('order190-mode','mode','field');
      await click('order190-role','role','DH');await page.locator('.order-candidate').first().waitFor({state:'visible'});
      await click('order190-exchange');await click('order190-clear');
      assert.equal(await page.locator('.order-candidate').count(),0);
      const probe=()=>page.evaluate(()=>({inner:innerWidth,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('#app *')].map(e=>({tag:e.tagName,cls:String(e.className?.baseVal??e.className).slice(0,120),left:Math.round(e.getBoundingClientRect().left),right:Math.round(e.getBoundingClientRect().right),w:e.scrollWidth,c:e.clientWidth})).filter(e=>e.right>document.documentElement.clientWidth+1||e.left< -1).slice(0,40)}));
      const original=await probe();report.layout_probes.push({width,phase:'original_after_clear',...original});
      if(original.inner!==width||original.scroll>width+2){
        // Diagnostic candidate only; no shipping HTML is changed.
        await page.addStyleTag({content:'.order190,.order190 .order-field,.order190 .order-detail,.order190 .order-bench,.order190 .order-tools,.order190 .order-tabs{min-width:0;max-width:100%}.order190 .order-detail,.order190 .order-bench{grid-template-columns:minmax(0,1fr)}.order190 .order-tools,.order190 .order-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}.order190 .order-field{min-height:288px}.order190 .order-candidate>span,.order190 .order-tools button{min-width:0;overflow-wrap:anywhere}'});
        await click('order190-role','role','DH');await page.locator('.order-candidate').first().waitFor({state:'visible'});
        const selected=await probe();report.layout_probes.push({width,phase:'candidate_selected',...selected});
        await click('order190-exchange');await click('order190-clear');assert.equal(await page.locator('.order-candidate').count(),0);
        const candidate=await probe();report.layout_probes.push({width,phase:'candidate_after_clear',...candidate});
        assert.equal(selected.inner,width,'candidate selected viewport');assert.ok(selected.scroll<=width+2,'candidate selected overflow');
        assert.equal(candidate.inner,width,'candidate clear viewport');assert.ok(candidate.scroll<=width+2,'candidate clear overflow');
      }
    });
    if(errors.length)report.errors.push({width,name:'all_page_errors',message:errors.join('; ').slice(0,2000)});
   }catch(e){report.errors.push({width,name:'setup',message:String(e.message).slice(0,1000)});}
   finally{await context.close();write();}
  }
 }finally{await browser.close();}
 const expected=54;
 report.expected_rows=expected;report.passed=report.rows.length===expected&&report.rows.every(x=>x.passed)&&report.stats_checks.length===24&&report.errors.length===0;write();
 console.log(JSON.stringify({expected,rows:report.rows.length,passed:report.rows.filter(x=>x.passed).length,errors:report.errors,layout_probes:report.layout_probes,stats_checks:report.stats_checks.length,action_tokens:[...new Set(report.rows.filter(r=>r.passed).flatMap(r=>r.trace.filter(e=>e.key==='action').map(e=>e.token)))].sort(),control_tokens:[...new Set(report.rows.filter(r=>r.passed).flatMap(r=>r.trace.map(e=>e.key+':'+e.token)))].sort()},null,2));
 if(!report.passed)process.exitCode=1;
})().catch(e=>{report.errors.push({name:'fatal',message:String(e.message).slice(0,1000)});write();process.exitCode=1;});
