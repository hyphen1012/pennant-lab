// Real render dispatch and event handlers, in seeded TEST PLAY state; no shipping modifications.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const source=fs.readFileSync('index.html','utf8'),base='http://127.0.0.1:8765/',marker="  const appRoot=document.querySelector('#app');";
const pin=crypto.createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex');assert.equal(pin,'1e6587c522f0c14eff08cf71b0b7489eb3d8b6b8');assert.equal(source.split(marker).length,2);
const names=['financeCrisisScreen','injuryAlertScreen','monthlyReviewScreen','draftRevealView'];
const instrument='const __plScreens=new Set();window.__plAudit={take:()=>{const a=[...__plScreens];__plScreens.clear();return a;}};\n'+names.map(n=>n+'=(fn=>function(...args){__plScreens.add('+JSON.stringify(n)+');return fn.apply(this,args);})('+n+');').join('\n')+'\n'+fs.readFileSync('scripts/event-route-fixture126.js','utf8')+'\n';
const cases=[['finance','financeCrisisScreen'],['injury','injuryAlertScreen'],['monthly','monthlyReviewScreen'],['draft-reveal','draftRevealView']];
(async()=>{const browser=await chromium.launch({headless:true}),rows=[],errors=[];fs.mkdirSync('test-results/browser',{recursive:true});
try{for(const width of [320,360,430]){const page=await browser.newPage({viewport:{width,height:850},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});let current='startup';page.on('pageerror',e=>errors.push({width,screen:current,error:e.name,kind:'page_error'}));
const action=(a,extra='')=>'[data-action="'+a+'"]'+extra;const click=async sel=>{await page.locator(sel).first().click({timeout:12000});await page.waitForTimeout(120);};
try{await page.route('**/*',async route=>{if(new URL(route.request().url()).origin!==new URL(base).origin){await route.abort();return;}if(route.request().url()!==base){await route.continue();return;}const res=await route.fetch();assert.equal(await res.text(),source);await route.fulfill({response:res,body:source.replace(marker,instrument+marker)});});
await page.goto(base);await page.locator(action('launch-start')).waitFor({timeout:20000});await page.waitForFunction(()=>!document.body.classList.contains('official-startup-active'),{},{timeout:25000});await click(action('launch-start'));await click(action('scenario-start','[data-value="facilities"]'));
for(const [name,fn] of cases){current=name;try{await page.evaluate(n=>window.__route126.setup(n),name);
if(name==='injury'||name==='draft-reveal')await click(action('flow-inbox'));
await page.waitForTimeout(120);const before=await page.evaluate(()=>({functions:window.__plAudit.take(),width:innerWidth,scroll:document.documentElement.scrollWidth,text:document.querySelector('#app')?.innerText?.length||0}));assert.ok(before.functions.includes(fn),'expected render route');assert.ok(before.text>0&&before.width===width&&before.scroll<=width+2,'viewport');
let clicks=0;
if(name==='finance'){await click(action('finance-gameover'));clicks++;}
if(name==='injury'){await click(action('injury-ack'));clicks++;}
if(name==='monthly'){for(let i=0;i<4;i++){await click(action('meeting-page','[data-step="1"]'));clicks++;}await click(action('finish-month'));clicks++;}
if(name==='draft-reveal'){await click(action('draft-reveal-close'));await click('button'+action('draft-confirm-accept'));clicks+=2;}
const post=await page.evaluate(n=>({completed:window.__route126.check(n),text:document.querySelector('#app')?.innerText?.length||0,scroll:document.documentElement.scrollWidth,inner:innerWidth}),name);assert.ok(post.completed&&post.text>0,'action transition');rows.push({width,name,function:fn,rendered:true,real_ui_clicks:clicks,completed:post.completed,inner:before.width,scroll:before.scroll});await page.screenshot({path:'test-results/browser/'+width+'-'+name+'.png'});
}catch(e){errors.push({width,screen:name,kind:'route_or_action',error:String(e.message).slice(0,700)});}}
}catch(e){errors.push({width,screen:current,kind:'setup',error:String(e.message).slice(0,700)});}finally{await page.close();}}
}finally{await browser.close();const report={schema:'SCREEN126_ROUTE_ACTION',source_blob:pin,scope:'Seeded isolated scenarios with real render dispatch and DOM clicks; not natural season emergence or real devices',rows,errors,all_user_paths_verified:false};fs.writeFileSync('test-results/browser/route126.json',JSON.stringify(report,null,2));console.log(JSON.stringify({schema:report.schema,rows:rows.length,clicks:rows.reduce((n,x)=>n+x.real_ui_clicks,0),errors},null,2));if(rows.length!==cases.length*3||errors.length)process.exitCode=1;}})().catch(e=>{console.error(e.name);process.exitCode=1;});
