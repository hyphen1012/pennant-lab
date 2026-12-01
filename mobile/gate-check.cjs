const assert=require('node:assert/strict');
const {createGate,createReward}=require('./src/gate.cjs');
const {createConnectionView}=require('./src/connection-ui.cjs');
async function connectionPresentationChecks(){
 const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
 function fixture(){
  let now=0,seq=0,startCount=0,backupCount=0;
  const nodes=new Map(),timers=new Map(),probes=[],phases=[],events=[];
  function node(){return {style:{},hidden:false,inert:false,attributes:{},textContent:'',setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this.attributes[k];},querySelector(k){if(!nodes.has(k))nodes.set(k,node());return nodes.get(k);}};}
  const root=node(),overlay=node();
  const document={querySelector:k=>k==='#app'?root:null,createElement:()=>overlay,body:{appendChild(){}}};
  const setTimer=(fn,ms)=>{const id=++seq;timers.set(id,{at:now+ms,fn});return id;};
  const clearTimer=id=>timers.delete(id);
  async function advance(ms){
   const end=now+ms;await flush();
   for(;;){const due=[...timers].filter(([,x])=>x.at<=end).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!due)break;
    const [id,x]=due;timers.delete(id);now=x.at;x.fn();await flush();}
   now=end;await flush();
  }
  let ui;
  function sync(){ui.sync();phases.push(overlay.hidden?'online':nodes.get('#pl-warning').hidden?'checking':'offline');}
  const gate=createGate({now:()=>now,probe:()=>new Promise((resolve,reject)=>probes.push({resolve,reject})),onChange:sync});
  ui=createConnectionView({gate,document,window:{dispatchEvent:e=>events.push(e.type)},setTimer,clearTimer});
  function checkState(phase,raw=phase){assert.equal(gate.status(),raw);assert.equal(root.inert,phase!=='online');assert.equal(overlay.hidden,phase==='online');assert.equal(nodes.get('#pl-waiting').hidden,phase!=='checking');assert.equal(nodes.get('#pl-warning').hidden,phase!=='offline');}
  ui.sync();ui.setBackup(async()=>{backupCount++;});ui.startWhenReady(()=>{startCount++;assert.equal(root.inert,false);assert.equal(overlay.hidden,true);});
  return {gate,ui,nodes,probes,phases,events,advance,checkState,started:()=>startCount,backups:()=>backupCount};
 }
 // Cold start: a failed first probe must never paint the offline dialog.
 const a=fixture();a.checkState('checking');assert.equal(a.nodes.get('#pl-wait-label').style.visibility,'hidden');
 const first=a.gate.check(true);await flush();await a.advance(100);a.probes[0].resolve(false);assert.equal(await first,false);await flush();a.checkState('checking','offline');
 for(let i=0;i<3;i++)a.gate.expire();await a.advance(399);assert.equal(a.probes.length,1);a.checkState('checking','offline');
 await a.advance(1);assert.equal(a.probes.length,2);await a.advance(1000);assert.equal(a.nodes.get('#pl-wait-label').style.visibility,'visible');a.checkState('checking','offline');
 a.probes[1].resolve(true);await flush();a.checkState('online');assert.equal(a.started(),1);assert.equal(a.phases.includes('offline'),false);
 await a.advance(13000);assert.equal(a.probes.length,2);assert.equal(a.started(),1);
 // Real disconnection: pause immediately, then warn only after confirmation.
 a.gate.invalidate();a.checkState('checking','offline');assert.equal(a.gate.ready(),false);await a.advance(400);assert.equal(a.probes.length,3);a.probes[2].resolve(false);await flush();
 await a.advance(1599);a.checkState('checking','offline');a.gate.expire();await a.advance(1);a.checkState('offline');
 assert.equal(a.nodes.get('#pl-backup').hidden,false);await a.nodes.get('#pl-backup').onclick();assert.equal(a.backups(),1);
 const retry=a.nodes.get('#pl-retry').onclick();await flush();a.probes[3].resolve(true);await retry;await flush();a.checkState('online');assert.equal(a.started(),1);
 assert.equal(a.ui.startWhenReady(()=>{throw Error('duplicate startup');}),false);
 // Hung retry has a finite warning deadline; the lease remains denied.
 const b=fixture();const f=b.gate.check(true);await flush();b.probes[0].reject(Error('transport'));assert.equal(await f,false);await flush();
 await b.advance(400);assert.equal(b.probes.length,2);await b.advance(11599);b.checkState('checking','offline');await b.advance(1);b.checkState('offline');assert.equal(b.started(),0);
 b.probes[1].resolve(true);await flush();b.checkState('online');assert.equal(b.started(),1);
 // Lifecycle invalidation cancels the warning episode and rejects stale replies.
 const c=fixture();const q=c.gate.check(true);await flush();c.probes[0].resolve(false);await q;await flush();await c.advance(400);assert.equal(c.probes.length,2);
 c.gate.setAppActive(false);c.checkState('checking');c.gate.setVisible(false);c.gate.setVisible(true);assert.equal(await c.gate.check(true),false);c.gate.setAppActive(true);
 const resume=c.gate.check(true);await flush();assert.equal(c.probes.length,3);c.probes[1].resolve(true);await flush();c.checkState('checking');assert.equal(c.started(),0);
 c.probes[2].resolve(true);assert.equal(await resume,true);await flush();c.checkState('online');await c.advance(13000);assert.equal(c.phases.includes('offline'),false);assert.equal(c.started(),1);
 // An ordinary successful launch introduces no retry or delay.
 const d=fixture();const normal=d.gate.check(true);await flush();d.probes[0].resolve(true);assert.equal(await normal,true);await flush();d.checkState('online');await d.advance(13000);assert.equal(d.probes.length,1);assert.equal(d.started(),1);assert.equal(d.phases.includes('offline'),false);
 assert.ok(a.events.includes('pl-native-suspend'));
 console.log('PASS native startup R155: transient failure, confirmed failure, finite deadline, recovery, stale lifecycle response, one-shot video');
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
