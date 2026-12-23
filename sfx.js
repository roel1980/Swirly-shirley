'use strict';
// Load before the first move. Only a player gesture opens the audio output.
const Sfx=(()=>{
  let ctx,master,bank,loading,primed=false;
  const download=()=>fetch('chimes.wav?v=13').then(r=>{
    if(!r.ok)throw Error('Missing audio');
    return r.arrayBuffer()
  }).catch(()=>null);
  let bytes=download();
  const button=document.getElementById('music'),preference='shirley.music';
  let muted=false,musicGain,fetching=false,retryAfter=0;
  try{muted=localStorage.getItem(preference)==='off'}catch{}
  function mix(){
    button.classList.toggle('muted',muted);
    button.title=muted?'Play music':'Mute music';
    button.setAttribute('aria-label',button.title);
    if(!musicGain)return;
    const gain=musicGain.gain,t=ctx.currentTime;
    gain.cancelScheduledValues(t);
    const silent=muted||document.hidden;
    gain.setTargetAtTime(silent ? 0 : .16,t,silent ? .012 : .25);
  }
  async function music(){
    if(muted||musicGain||fetching||performance.now()<retryAfter)return;
    fetching=true;
    try{
      const response=await fetch('veil.mp3');
      if(!response.ok)throw Error('Missing music');
      const buffer=await ctx.decodeAudioData(await response.arrayBuffer());
      // Matching handles on both sides keep encoder padding outside the loop.
      const source=ctx.createBufferSource(),volume=ctx.createGain();
      volume.gain.value=0;
      source.buffer=buffer;
      source.loop=true;
      source.loopStart=.6;
      source.loopEnd=90.6;
      source.connect(volume);
      volume.connect(ctx.destination);
      source.start(0,source.loopStart);
      musicGain=volume;mix();
    }catch{retryAfter=performance.now()+10000}
    finally{fetching=false}
  }
  button.onclick=()=>{
    muted=!muted;
    try{localStorage.setItem(preference,muted?'off':'on')}catch{}
    mix();
    if(!muted){retryAfter=0;unlock()}
  };
  document.addEventListener('visibilitychange',()=>{
    mix();
    if(!document.hidden&&ctx)unlock();
  });
  mix();
  function unlock(){
    try{
      if(!ctx){
        ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
        master=ctx.createGain();
        master.gain.value=.89;
        master.connect(ctx.destination);
      }
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
      if(!primed){
        const silent=ctx.createBufferSource();
        silent.buffer=ctx.createBuffer(1,1,ctx.sampleRate);
        silent.connect(master);silent.start();
        primed=true;
      }
      music();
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
  return {ready:bytes.then(()=>{}),unlock,play}
})();
