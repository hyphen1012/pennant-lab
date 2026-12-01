const assert=require('node:assert/strict');
const {createGate,createReward}=require('./src/gate.cjs');
const {createConnectionView}=require('./src/connection-ui.cjs');
async function connectionPresentationChecks(){
 let now=0,resolve,counts=0,changes=[],startCount=0,backupCount=0;
 let g;
 const nodes=new Map();
 function node(){
   return {style:{},hidden:false,inert:false,attributes:{},textContent:'',setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this.attributes[k];},querySelector(k){if(!nodes.has(k))nodes.set(k,node());return nodes.get(k);}};
 }
 const root=node(),overlay=node(),children=[],events=[];
 const doc={querySelector:k=>k==='#app'?root:null,createElement:()=>overlay,body:{appendChild(el){children.push(el);}}};
 let timers=new Map(),nextId=0;
 const setTimer=fn=>{const id=++nextId;timers.set(id,fn);return id;};
 const clearTimer=id=>timers.delete(id);
 const runTimers=()=>{const pending=[...timers.values()];timers.clear();for(const fn of pending)fn();};
 g=createGate({now:()=>now,ttl:10,probe:()=>{counts++;return new Promise(r=>resolve=r);},onChange:()=>{changes.push(g.status());ui.sync();}});
 const ui=createConnectionView({gate:g,document:doc,window:{dispatchEvent:e=>events.push(e.type)},setTimer,clearTimer});
 const warning=()=>nodes.get('#pl-warning'),waiting=()=>nodes.get('#pl-waiting'),label=()=>nodes.get('#pl-wait-label');
 function checkState(phase){
  assert.equal(g.status(),phase);
  assert.equal(root.inert,phase!=='online');
  assert.equal(overlay.hidden,phase==='online');
  assert.equal(waiting().hidden,phase!=='checking');
  assert.equal(warning().hidden,phase!=='offline');
  assert.equal(overlay.style.display,phase==='online'?'none':'grid');
 }
 // Initial display, backup registration, repeated expiry and slow success.
 ui.sync();checkState('checking');assert.equal(label().style.visibility,'hidden');
 ui.setBackup(async()=>{backupCount++;});checkState('checking');
 assert.equal(ui.startWhenReady(()=>{startCount++;assert.equal(root.inert,false);assert.equal(overlay.hidden,true);}),false);
 const first=g.check(true);await Promise.resolve();g.expire();checkState('checking');
 runTimers();assert.equal(label().style.visibility,'visible');assert.equal(startCount,0);
 resolve(true);assert.equal(await first,true);checkState('online');assert.equal(startCount,1);
 assert.equal(ui.startWhenReady(()=>{startCount++;}),false);
 assert.equal(children.length,1);assert.equal(changes.includes('offline'),false);
 // Existing confirmed lease expires while a renewal is pending, but remains fail-closed.
 now=5;const renewing=g.check(true);await Promise.resolve();now=10;assert.equal(g.expire(),true);checkState('checking');
 resolve(true);assert.equal(await renewing,true);checkState('online');assert.equal(startCount,1);
 // Explicit disconnection and failed retry show the real warning, including backup.
 g.invalidate();checkState('offline');assert.equal(nodes.get('#pl-backup').hidden,false);
 await nodes.get('#pl-backup').onclick();assert.equal(backupCount,1);
 const retry=nodes.get('#pl-retry').onclick();await Promise.resolve();resolve(false);await retry;checkState('offline');
 assert.match(nodes.get('#pl-status').textContent,/接続できません/);
 const recovery=nodes.get('#pl-retry').onclick();await Promise.resolve();resolve(true);await recovery;checkState('online');assert.equal(startCount,1);
 // Background/resume cannot present an unverified connection as online or false offline.
 const before=g.check(true);await Promise.resolve();const stale=resolve;
 g.setAppActive(false);checkState('checking');g.setVisible(false);g.setVisible(true);
 assert.equal(await g.check(true),false);g.setAppActive(true);
 const after=g.check(true);await Promise.resolve();const fresh=resolve;
 stale(true);assert.equal(await before,false);checkState('checking');
 fresh(true);assert.equal(await after,true);checkState('online');assert.equal(startCount,1);
 // A cold confirmed failure does not consume the startup callback.
 let probeOK=false,late=0;
 const g2=createGate({probe:async()=>probeOK});assert.equal(g2.status(),'checking');
 assert.equal(await g2.check(true),false);assert.equal(g2.status(),'offline');
 const ui2=createConnectionView({gate:g2,document:doc,window:{dispatchEvent:()=>{}},setTimer,clearTimer});
 ui2.sync();ui2.startWhenReady(()=>late++);assert.equal(late,0);probeOK=true;assert.equal(await g2.check(true),true);ui2.sync();ui2.sync();assert.equal(late,1);
 const bad=createGate({probe:async()=>{throw Error('transport');}});
 assert.equal(await bad.check(true),false);assert.equal(bad.status(),'offline');
 assert.ok(events.includes('pl-native-suspend'));assert.ok(counts>=5);
 console.log('PASS native startup presentation: no false offline warning, delayed neutral wait, confirmed failure, backup, recovery, lifecycle, one-shot startup');
}

(async()=>{
 await connectionPresentationChecks();
 let now=0,connected=false,probeCount=0,changes=[];
 const g=createGate({now:()=>now,ttl:10,probe:async()=>{probeCount++;return connected;},onChange:x=>changes.push(x)});
 assert.equal(g.ready(),false);assert.equal(await g.check(),false);
 connected=true;assert.equal(await g.check(),true);assert.equal(await g.check(),true);assert.equal(probeCount,2);
 now=11;assert.equal(g.ready(),false);connected=false;assert.equal(await g.check(),false);
 connected=true;assert.equal(await g.check(true),true);now=5;assert.equal(g.ready(),false);assert.equal(g.expire(),true);assert.equal(changes.at(-1),false);
 now=12;assert.equal(g.ready(),false);assert.equal(await g.check(true),true);
 let tick=0,resolveProbe;const leaseEvents=[];let initial=true;
 const lease=createGate({now:()=>tick,ttl:10,onChange:x=>leaseEvents.push(x),probe:()=>initial?Promise.resolve(true):new Promise(r=>resolveProbe=r)});
 assert.equal(await lease.check(),true);initial=false;tick=8;const renewal=lease.check(true);await Promise.resolve();tick=10;assert.equal(lease.expire(),true);assert.equal(leaseEvents.at(-1),false);assert.equal(lease.ready(),false);resolveProbe(true);assert.equal(await renewal,true);assert.equal(lease.ready(),true);
 let release;const delayed=createGate({probe:()=>new Promise(r=>release=r)});
 const pending=delayed.check();await Promise.resolve();delayed.invalidate();release(true);assert.equal(await pending,false);assert.equal(delayed.ready(),false);
 const lifecycle=createGate({probe:async()=>true});
 assert.equal(await lifecycle.check(),true);lifecycle.setAppActive(false);lifecycle.setVisible(false);lifecycle.setVisible(true);
 assert.equal(await lifecycle.check(true),false);assert.equal(lifecycle.ready(),false);
 lifecycle.setAppActive(true);assert.equal(await lifecycle.check(true),true);lifecycle.setVisible(false);lifecycle.setAppActive(true);
 assert.equal(await lifecycle.check(true),false);lifecycle.setVisible(true);assert.equal(await lifecycle.check(true),true);
 let ads=0,consent=false,init=0,reward={type:'item',amount:1};
 const r=createReward({online:async()=>true,consent:async()=>consent,initialize:async()=>{init++},prepare:async()=>{},show:async()=>{ads++;return reward}});
 await assert.rejects(r());assert.equal(ads,0);consent=true;assert.equal(await r(),true);reward={type:'item',amount:0};assert.equal(await r(),false);assert.equal(init,1);
 const fail=createReward({online:async()=>true,consent:async()=>true,initialize:async()=>{},prepare:async()=>{},show:async()=>{throw Error('cancelled')}});
 await assert.rejects(fail());let finish;const slow=createReward({online:async()=>true,consent:async()=>true,initialize:async()=>{},prepare:async()=>{},show:()=>new Promise(r=>finish=r)});const first=slow();assert.equal(await slow(),false);while(!finish)await Promise.resolve();finish({type:'x',amount:1});assert.equal(await first,true);
 console.log('PASS native connectivity freshness, stale response, consent, no reward on cancel, concurrency');
})().catch(e=>{console.error(e);process.exitCode=1;});
