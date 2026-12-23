'use strict';
// Music and game effects share a context but use independent outputs.
const Sfx=(()=>{
  let ctx,master,bank,loading,primed=false;
  const download=()=>fetch('chimes.wav?v=13').then(r=>{
    if(!r.ok)throw Error('Missing audio');
    return r.arrayBuffer()
  }).catch(()=>null);
  let bytes=download();
  const button=document.getElementById('music'),preference='shirley.music';
  const loopStart=.6,period=90;
  let muted=false,track,voice,offset=0,fetching=false,retryAfter=0,leaving=false;
  try{muted=localStorage.getItem(preference)==='off'}catch{}
  function updateButton(){
    const enabled=!muted&&ctx?.state==='running'&&!retryAfter;
    button.classList.toggle('muted',!enabled);
    button.title=enabled?'Mute music':'Play music';
    button.setAttribute('aria-label',button.title);
  }
  function stopMusic(){
    if(!voice)return;
    const {source,volume,start}=voice;
    offset=(offset+ctx.currentTime-start)%period;
    voice=null;
    // Remove the loop from the output, including in throttled web views.
    source.stop();
    source.disconnect();
    volume.disconnect();
  }
  function sync(){
    updateButton();
    if(muted||document.hidden||leaving||ctx?.state!=='running'){
      stopMusic();
      return;
    }
    if(voice||!track)return;
    const source=ctx.createBufferSource(),volume=ctx.createGain();
    const start=ctx.currentTime;
    source.buffer=track;
    // Keep MP3 padding outside the seamless 90-second loop.
    source.loop=true;
    source.loopStart=loopStart;
    source.loopEnd=loopStart+period;
    volume.gain.value=0;
    volume.gain.setTargetAtTime(.16,start,.18);
    source.connect(volume);
    volume.connect(ctx.destination);
    source.start(start,loopStart+offset);
    voice={source,volume,start};
  }
  async function music(){
    if(muted||track||fetching||performance.now()<retryAfter)return;
    fetching=true;
    retryAfter=0;
    try{
      const response=await fetch('veil.mp3');
      if(!response.ok)throw Error('Missing music');
      track=await ctx.decodeAudioData(await response.arrayBuffer());
    }catch{retryAfter=performance.now()+10000}
    finally{fetching=false;sync()}
  }
  button.onclick=()=>{
    // If autoplay is blocked, the first press enables music.
    muted=!button.classList.contains('muted');
    try{localStorage.setItem(preference,muted?'off':'on')}catch{}
    if(!muted){retryAfter=0;unlock()}
    else sync();
  };
  window.addEventListener('storage',e=>{
    if(e.key!==preference)return;
    muted=e.newValue==='off';
    if(muted)sync();else autoplay();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stopMusic();else autoplay();
  });
  window.addEventListener('pagehide',()=>{leaving=true;stopMusic()});
  window.addEventListener('pageshow',e=>{
    if(e.persisted){leaving=false;autoplay()}
  });
  function autoplay(){
    updateButton();
    if(!muted&&!document.hidden&&!leaving)unlock(false);
  }
  function unlock(gesture=true){
    try{
      if(!ctx){
        ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
        ctx.onstatechange=sync;
        master=ctx.createGain();
        master.gain.value=.89;
        master.connect(ctx.destination);
      }
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
      if(gesture&&!primed){
        const silent=ctx.createBufferSource();
        silent.buffer=ctx.createBuffer(1,1,ctx.sampleRate);
        silent.connect(master);silent.start();
        primed=true;
      }
      music();sync();
      if(!loading&&!bank){
        bytes??=download();
        loading=bytes.then(data=>data?ctx.decodeAudioData(data):null)
          .then(decoded=>{bank=decoded}).catch(()=>{})
          .finally(()=>{bytes=loading=null});
      }
    }catch{} // A denied audio session must never block a move.
  }
  function play(name,{x=2.5,rate=1,gain=1,delay=0}={}){
    if(!ctx||document.hidden)return;
    const at=performance.now()+delay*1000;
    function start(){
      try{
        const left=(at-performance.now())/1000;
        if(!bank||document.hidden||ctx.state!=='running'||left<-.35)return;
        const [offset,duration]=Cues[name],when=ctx.currentTime+Math.max(0,left);
        const source=ctx.createBufferSource(),volume=ctx.createGain();
        source.buffer=bank;source.playbackRate.value=rate;
        volume.gain.value=gain;
        source.connect(volume);
        const pan=ctx.createStereoPanner?.();
        if(pan){pan.pan.value=(x-2.5)*.11;volume.connect(pan);pan.connect(master)}
        else volume.connect(master);
        source.onended=()=>{source.disconnect();volume.disconnect();pan?.disconnect()};
        source.start(when,offset);
        source.stop(when+duration/rate);
      }catch{}
    }
    if(bank)start();
    else loading?.then(start);
  }
  return {ready:bytes.then(()=>{}),autoplay,unlock,play}
})();
