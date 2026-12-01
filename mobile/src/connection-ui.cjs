// Presentation of the native connectivity gate. No new authority to advance the game.
// The lease itself, not visibility or the grace delay, decides whether controls can act.
function createConnectionView({gate,document,window,setTimer=setTimeout,clearTimer=clearTimeout}){
  let backup=null,overlay=null,waiting=null,warning=null,content=null,phase=null,timer=null,startup=null,started=false,offlineEpisode=null;
  function visible(el,show,display='block'){el.hidden=!show;el.style.display=show?display:'none';}
  function create(){
    overlay=document.createElement('section');
    overlay.id='pl-native-connection';
    overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#000;color:#fff;display:none;place-items:center;padding:24px;text-align:center;font:16px system-ui';
    overlay.hidden=true;
    overlay.innerHTML='<div id="pl-waiting" hidden style="display:none"><p id="pl-wait-label" style="visibility:hidden;color:#aeb8c8" aria-live="polite">接続確認中…</p></div><div id="pl-warning" hidden style="display:none;max-width:360px"><h2>PENNANT LAB</h2><p>インターネット接続が必要です。セーブデータを保持したまま進行を停止しています。</p><button id="pl-retry" style="padding:14px 28px">再接続を確認</button><p id="pl-status" aria-live="polite"></p><button id="pl-backup" style="padding:12px" hidden>バックアップを共有</button></div>';
    waiting=overlay.querySelector('#pl-waiting');
    warning=overlay.querySelector('#pl-warning');
    content=overlay.querySelector('#pl-status');
    overlay.querySelector('#pl-retry').onclick=async()=>{content.textContent='接続確認中…';const ok=await gate.check(true);content.textContent=ok?'':'接続できません。通信環境を確認してください。';};
    overlay.querySelector('#pl-backup').onclick=async()=>{try{if(backup)await backup();}catch{content.textContent='バックアップ共有に失敗しました。保存データは保持されています。';}};
    document.body.appendChild(overlay);
  }
  function flushStartup(){
    if(started||!startup||!gate.ready())return false;
    const fn=startup;startup=null;started=true;
    // Same turn as unlocking the confirmed connection, so the title cannot
    // accept a click between the wait screen and the official startup video.
    fn();
    return true;
  }
  // The native bridge can report one transient failure while its network is
  // still initializing. Keep the lease fail-closed, but confirm the warning.
  function clearEpisode(){
    if(!offlineEpisode)return;
    for(const id of offlineEpisode.timers)clearTimer(id);
    offlineEpisode=null;
  }
  function presentationStatus(){
    const raw=gate.status();
    if(raw!=='offline'){clearEpisode();return raw;}
    if(!offlineEpisode){
      const e={timers:[],minElapsed:false,retryDone:false,hard:false};
      offlineEpisode=e;
      const later=(ms,fn)=>e.timers.push(setTimer(()=>{if(offlineEpisode===e)fn();},ms));
      later(400,()=>{
        // One bounded retry per uninterrupted offline episode; gate.check
        // deduplicates in-flight probes. No stale result grants a lease.
        void (async()=>{
          try{if(gate.status()==='offline')await gate.check(true);}catch{}
          finally{if(offlineEpisode===e){e.retryDone=true;sync();}}
        })();
      });
      later(2000,()=>{e.minElapsed=true;sync();});
      later(12000,()=>{e.hard=true;sync();});
    }
    return offlineEpisode.hard||(offlineEpisode.minElapsed&&offlineEpisode.retryDone)?'offline':'checking';
  }
  function sync(){
    const next=presentationStatus(),online=next==='online';
    if(!online)window.dispatchEvent(new Event('pl-native-suspend'));
    const root=document.querySelector('#app');if(root)root.inert=!online;
    if(!overlay)create();
    if(next!==phase){
      if(timer!==null){clearTimer(timer);timer=null;}
      phase=next;
      const label=overlay.querySelector('#pl-wait-label');label.style.visibility='hidden';
      content.textContent='';
      if(next==='checking'){
        // A fast startup remains black, matching the start of the official video.
        // Only a longer wait reveals neutral text; never the offline warning.
        timer=setTimer(()=>{timer=null;if(phase==='checking')label.style.visibility='visible';},600);
      }
    }
    overlay.style.background=next==='offline'?'#07101f':'#000';
    overlay.setAttribute('role',next==='offline'?'dialog':'status');
    if(next==='offline'){overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','通信状態');}
    else{overlay.removeAttribute('aria-modal');overlay.setAttribute('aria-label','接続確認中');}
    visible(waiting,next==='checking');
    visible(warning,next==='offline');
    visible(overlay.querySelector('#pl-backup'),next==='offline'&&typeof backup==='function','inline-block');
    visible(overlay,!online,'grid');
    if(online)flushStartup();
  }
  function setBackup(fn){backup=typeof fn==='function'?fn:null;sync();}
  function startWhenReady(fn){
    if(typeof fn!=='function'||started||startup)return false;
    startup=fn;return flushStartup();
  }
  return {sync,setBackup,startWhenReady};
}
module.exports={createConnectionView};
