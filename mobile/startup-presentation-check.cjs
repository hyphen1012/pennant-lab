const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {prepareVideoPresentation,patchStartupPresentation}=require('./startup-presentation.cjs');
function mock(withFrame=true){
  const listeners=new Map(),frames=new Map();let next=0;
  const v={controls:true,style:{},paused:true,readyState:0,currentTime:0,muted:false,volume:0.7,playbackRate:1,src:'original.mp4',poster:'',removeAttribute(k){assert.equal(k,'controls');},addEventListener(k,fn){listeners.set(k,fn);},removeEventListener(k,fn){if(listeners.get(k)===fn)listeners.delete(k);},emit(k){listeners.get(k)?.();},frames,listeners};
  if(withFrame){v.requestVideoFrameCallback=fn=>{frames.set(++next,fn);return next;};v.cancelVideoFrameCallback=id=>frames.delete(id);}
  return v;
}
// Pre-play, decoded frame, unchanged soundtrack, cleanup.
const v=mock();const dispose=prepareVideoPresentation(v);
assert.match(v.poster,/^data:image\/png;base64,/);assert.equal(v.controls,false);assert.equal(v.style.opacity,'0');
v.emit('timeupdate');assert.equal(v.style.opacity,'0');
v.paused=false;v.readyState=2;v.emit('playing');assert.equal(v.style.opacity,'0');assert.equal(v.frames.size,1);
const cb=[...v.frames.values()][0];v.frames.clear();cb();assert.equal(v.style.opacity,'1');assert.equal(v.listeners.size,0);
assert.equal(v.muted,false);assert.equal(v.volume,0.7);assert.equal(v.playbackRate,1);assert.equal(v.currentTime,0);assert.equal(v.src,'original.mp4');dispose();
// Browsers without frame callbacks, and callbacks that never arrive.
const w=mock(false);prepareVideoPresentation(w);w.paused=false;w.readyState=2;w.emit('playing');assert.equal(w.style.opacity,'1');
const x=mock();prepareVideoPresentation(x);x.paused=false;x.readyState=2;x.emit('playing');x.currentTime=0.04;x.emit('timeupdate');assert.equal(x.style.opacity,'1');assert.equal(x.frames.size,0);
// Cancellation and stale frame must not uncover a retired video.
const y=mock();const stop=prepareVideoPresentation(y);y.paused=false;y.readyState=2;y.emit('playing');const late=[...y.frames.values()][0];stop();late();assert.equal(y.style.opacity,'0');assert.equal(y.frames.size,0);assert.equal(y.listeners.size,0);
const z=mock();prepareVideoPresentation(z);z.emit('error');assert.equal(z.style.opacity,'0');assert.equal(z.listeners.size,0);
// Compile the real source after applying only native packaging anchors.
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const html=patchStartupPresentation(source);
assert.notEqual(source,html);assert.match(html,/disposeStartupPresentation=\(function prepareVideoPresentation/);
assert.match(html,/video\.src=STARTUP_MEDIA\.video;document\.body\.appendChild\(video\);/);
assert.match(html,/disposeStartupPresentation\?\.\(\)/);
new Function(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
assert.throws(()=>patchStartupPresentation(html));
console.log('PASS native startup presentation: black poster, first frame, fallback, stale callback, cleanup, untouched media clock/audio, packaging syntax');
