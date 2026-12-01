import {Capacitor,CapacitorHttp} from '@capacitor/core';
import {App} from '@capacitor/app';
import {Filesystem,Directory,Encoding} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {AdMob,AdmobConsentStatus} from '@capacitor-community/admob';
import {createGate,createReward} from './gate.cjs';
import {createConnectionView} from './connection-ui.cjs';
const config=__PL_CONFIG__;
const native=Capacitor.isNativePlatform();
if(native){
  let consentInfo=null;
  // Monotonic time is independent of manual device clock changes.
  const gate=createGate({now:()=>performance.now(),probe:async()=>{
    const response=await CapacitorHttp.get({url:config.health+'?n='+Date.now(),headers:{'Cache-Control':'no-cache'},connectTimeout:5000,readTimeout:5000,responseType:'text'});
    return response.status===200&&String(response.data).trim()==='PENNANT-LAB-ONLINE-v1';
  },onChange:()=>view.sync()});
  const view=createConnectionView({gate,document,window});
  let consentPending=null;
  async function refreshConsent(){
    if(consentPending)return consentPending;
    consentPending=AdMob.requestConsentInfo();
    try{consentInfo=await consentPending;return consentInfo;}finally{consentPending=null;}
  }
  const reward=createReward({
    online:()=>gate.check(true),
    consent:async()=>{
      let info=consentInfo||await refreshConsent();
      if(info.isConsentFormAvailable&&info.status===AdmobConsentStatus.REQUIRED)info=await AdMob.showConsentForm();
      consentInfo=info;return info.canRequestAds===true;
    },
    initialize:()=>AdMob.initialize(),
    prepare:()=>AdMob.prepareRewardVideoAd({adId:config.units[Capacitor.getPlatform()],npa:true}),
    show:()=>AdMob.showRewardVideoAd()
  });
  window.PennantNative={
    ready:gate.ready,check:gate.check,reward,
    setBackup:view.setBackup,startWhenReady:view.startWhenReady,
    async exportSave(json,name){
      const path='pennant-'+Date.now()+'-'+name;
      const result=await Filesystem.writeFile({path,data:json,directory:Directory.Cache,encoding:Encoding.UTF8});
      try{await Share.share({title:'PENNANT LAB セーブデータ',files:[result.uri]});}
      finally{await Filesystem.deleteFile({path,directory:Directory.Cache}).catch(()=>{});}
    },
    async shareImage(data,name){
      if(typeof data!=='string'||data.length>20*1024*1024||!/^PENNANT_LAB_\d+_memorial\.png$/.test(name))throw Error('invalid memorial image');
      const path='pennant-'+Date.now()+'-'+name;
      const result=await Filesystem.writeFile({path,data,directory:Directory.Cache});
      try{await Share.share({title:'PENNANT LAB 記念アート',files:[result.uri]});}
      finally{await Filesystem.deleteFile({path,directory:Directory.Cache}).catch(()=>{});}
    },
    async privacy(){await AdMob.showPrivacyOptionsForm();await refreshConsent();}
  };
  document.addEventListener('visibilitychange',()=>{gate.setVisible(!document.hidden);if(!document.hidden)void gate.check(true);});
  window.addEventListener('offline',()=>gate.invalidate());
  window.addEventListener('online',()=>void gate.check(true));
  App.addListener('appStateChange',({isActive})=>{gate.setAppActive(isActive);if(isActive)void gate.check(true);});
  // If the main thread was paused, enforce expiry before an app control acts.
  window.addEventListener('click',e=>{const root=document.querySelector('#app');if(root?.contains(e.target)&&!gate.ready()){gate.expire();e.preventDefault();e.stopImmediatePropagation();void gate.check(true);}},true);
  document.addEventListener('click',e=>{if(e.target.closest?.('[data-mobile-privacy]')){e.preventDefault();e.stopImmediatePropagation();void window.PennantNative.privacy().catch(()=>alert('広告のプライバシー設定を開けませんでした。'));}},true);
  gate.setVisible(!document.hidden);
  view.sync();
  void gate.check(true).then(ok=>{if(ok)void refreshConsent().catch(()=>{});});
  setInterval(()=>{if(!document.hidden)gate.expire();},1000);
  setInterval(()=>{if(!document.hidden)void gate.check(true);},10000);
}
