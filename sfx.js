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
  // The title uses Starlit Veil. Level 1 starts the rotating soundtrack.
  // Match the perceived volume of the six masters.
  const songs=[
    ['cloud-skipping.mp3',.23],['pearl-tide.mp3',.24],
    ['apricot-moon.mp3',.235],['firefly-waltz.mp3',.245],
    ['honeylight.mp3',.225],['veil.mp3',.16]
  ];
  const loopStart=.6,period=90,fade=.18;
  const cache=new Map(),tails=new Set();
  let selected=songs.length-1,muted=false,voice,offset=0,retryAfter=0,leaving=false;
  try{muted=localStorage.getItem(preference)==='off'}catch{}
  function updateButton(){
    const enabled=!muted&&ctx?.state==='running'&&(!!voice||!retryAfter);
    button.classList.toggle('muted',!enabled);
    button.title=enabled?'Mute music':'Play music';
    button.setAttribute('aria-label',button.title);
  }
  function disconnect(v){
    v.source.disconnect();
    v.volume.disconnect();
    tails.delete(v);
  }
  function stopMusic(){
    // Silence both sides of a transition immediately, including on page hide.
    for(const tail of tails){
      tail.source.stop();
      disconnect(tail);
    }
    if(!voice)return;
    if(voice.index===selected)offset=(offset+ctx.currentTime-voice.start)%period;
    voice.source.stop();
    disconnect(voice);
    voice=null;
  }
  function crossfade(buffer){
    const start=ctx.currentTime;
    const source=ctx.createBufferSource(),volume=ctx.createGain();
    const gain=songs[selected][1];
    source.buffer=buffer;
    // Keep MP3 padding outside each 90-second loop.
    source.loop=true;
    source.loopStart=loopStart;
    source.loopEnd=loopStart+period;
    volume.gain.setValueAtTime(0,start);
    volume.gain.linearRampToValueAtTime(gain,start+fade);
    source.connect(volume);
    volume.connect(ctx.destination);
    source.start(start,loopStart+offset);
    if(voice){
      const old=voice,level=old.volume.gain;
      const currentGain=old.gain*Math.min(1,(start-old.start)/fade);
      level.cancelScheduledValues(start);
      level.setValueAtTime(currentGain,start);
      level.linearRampToValueAtTime(0,start+fade);
      tails.add(old);
      old.source.onended=()=>disconnect(old);
      old.source.stop(start+fade);
    }
    voice={source,volume,start,gain,index:selected};
  }
  async function load(index){
    if(cache.has(index))return;
    const entry={};
    cache.set(index,entry);
    try{
      const response=await fetch(songs[index][0]);
      if(!response.ok)throw Error('Missing music');
      const data=await response.arrayBuffer();
      if(cache.get(index)!==entry)return;
      entry.buffer=await ctx.decodeAudioData(data);
    }catch{
      if(cache.get(index)!==entry)return;
      cache.delete(index);
      if(index===selected){retryAfter=performance.now()+10000;updateButton()}
      return;
    }
    // A slow download from an earlier level must never replace the new song.
    if(cache.get(index)===entry&&index===selected)sync();
  }
  function sync(){
    if(muted||document.hidden||leaving||!ctx){
      stopMusic();updateButton();return;
    }
    const buffer=cache.get(selected)?.buffer;
    if(!buffer&&performance.now()>=retryAfter){
      retryAfter=0;load(selected);
    }
    if(ctx.state!=='running')stopMusic();
    else if(buffer&&voice?.index!==selected){
      crossfade(buffer);
      load((selected+1)%songs.length);
    }
    updateButton();
  }
  function level(number){
    const index=(number-1)%songs.length;
    if(index===selected)return;
    selected=index;
    offset=retryAfter=0;
    // Retain only the current level and the next one on mobile devices.
    for(const k of cache.keys()){
      if(k!==selected&&k!==(selected+1)%songs.length)cache.delete(k);
    }
    sync();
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
      sync();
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
  return {ready:bytes.then(()=>{}),autoplay,unlock,play,level}
})();
