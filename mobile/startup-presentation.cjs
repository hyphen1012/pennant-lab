// Native packaging only: suppress a platform poster/play overlay until a decoded
// video frame is available. Do not change the media, audio, clock or play policy.
function prepareVideoPresentation(video){
  video.poster='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC';
  video.controls=false;
  video.removeAttribute('controls');
  video.style.opacity='0';
  let closed=false,frameId=null;
  function dispose(){
    if(closed)return;
    closed=true;
    video.removeEventListener('playing',playing);
    video.removeEventListener('timeupdate',progress);
    video.removeEventListener('ended',dispose);
    video.removeEventListener('error',dispose);
    if(frameId!==null){try{video.cancelVideoFrameCallback?.(frameId);}catch{}frameId=null;}
  }
  function reveal(){
    if(closed||video.paused||video.readyState<2)return;
    video.style.opacity='1';
    dispose();
  }
  function playing(){
    if(closed||frameId!==null)return;
    if(typeof video.requestVideoFrameCallback==='function'){
      try{frameId=video.requestVideoFrameCallback(()=>{frameId=null;reveal();});return;}catch{}
    }
    reveal();
  }
  function progress(){if(video.currentTime>0)reveal();}
  video.addEventListener('playing',playing);
  video.addEventListener('timeupdate',progress);
  video.addEventListener('ended',dispose);
  video.addEventListener('error',dispose);
  return dispose;
}
function patchStartupPresentation(html){
  function replace(a,b){if(html.split(a).length!==2)throw Error('native startup presentation anchor missing: '+a);html=html.replace(a,()=>b);}
  const css='.official-startup-video{position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:2147483000;pointer-events:auto}';
  replace(css,css+'\n.official-startup-video::-webkit-media-controls{display:none!important;opacity:0!important}\n.official-startup-video::-webkit-media-controls-overlay-play-button{display:none!important;opacity:0!important}\n.official-startup-video::-webkit-media-controls-start-playback-button{display:none!important;opacity:0!important}');
  replace('let video=null,watchdog=null,done=false;', 'let video=null,watchdog=null,done=false,disposeStartupPresentation=null;');
  replace('const retiring=video;video=null;', 'disposeStartupPresentation?.();disposeStartupPresentation=null;\n      const retiring=video;video=null;');
  replace('video.src=STARTUP_MEDIA.video;document.body.appendChild(video);', 'disposeStartupPresentation=('+prepareVideoPresentation.toString()+')(video);\n      video.src=STARTUP_MEDIA.video;document.body.appendChild(video);');
  return html;
}
module.exports={prepareVideoPresentation,patchStartupPresentation};
