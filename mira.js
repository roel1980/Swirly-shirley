'use strict';
// Each strip is a separate Blender render pass. Units are board cells.
const Mira=(()=>{
  const seer=document.querySelector('.seer'),offering=seer.querySelector('.offering');
  const quiet=matchMedia('(prefers-reduced-motion: reduce)'),modal=document.querySelector('#modal');
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  function strip(name,cols,rows){
    const layer=seer.querySelector('.'+name);
    let frame=-1;
    return index=>{
      if(index===frame)return;
      frame=index;
      layer.style.backgroundPosition=(index%cols*100/(cols-1))+'% '+(Math.floor(index/cols)*100/(rows-1))+'%';
    };
  }
  const portrait=strip('portrait',5,5),palms=strip('palms',4,3),tips=strip('fingers',4,3);
  const torso=seer.querySelector('.portrait');
  // The middle 33 poses span the small arc swept at rest. The other
  // 16 retain the original wide spacing for fast swipes.
  const hair=new Image(),ctx=seer.querySelector('.locks canvas').getContext('2d');
  let lastHair=-1;
  function locks(sway){
    if(!hair.complete||!hair.naturalWidth)return;
    const t=9*clamp(sway,-1,1);
    const frame=24+(Math.abs(t)<=1 ? t*16 : Math.round(t)+Math.sign(t)*15);
    if(frame===lastHair)return;
    lastHair=frame;
    const left=Math.floor(frame),fraction=frame-left;
    function draw(index,alpha){
      ctx.globalAlpha=alpha;
      ctx.drawImage(hair,index%7*432,Math.floor(index/7)*312,432,312,0,0,432,312);
    }
    // Interpolate premultiplied colours and alpha so the edges stay soft.
    ctx.clearRect(0,0,432,312);
    ctx.globalCompositeOperation='source-over';
    draw(left,1-fraction);
    if(fraction){
      ctx.globalCompositeOperation='lighter';
      draw(left+1,fraction);
    }
  }
  const ready=Promise.allSettled([...'mhbf'].map(k=>{
    const i=k==='h'?hair:new Image();
    i.src='mira-'+k+'.webp'+(k==='h'?'?v=10':k==='m'?'?v=11':'');
    return i.decode();
  })).then(()=>{locks(0);seer.classList.add('ready')});
  let x=3,goal=3,look=0,direction=0,wind=0,windSpeed=0,until=0;
  let swayPhase=0,previous=0,nextBlink=performance.now()+2400,blinkUntil=0,grip=6,handTime=0;
  let handStart=6,handEnd=6,handDuration=0,loaded=false;
  function pose(n){
    grip=n;palms(n);tips(n);
  }
  function gesture(to,duration){
    handStart=grip;handEnd=to;handTime=performance.now();handDuration=duration;
    if(quiet.matches)pose(to);
  }
  function place(n){
    x=n;seer.style.transform='translate3d('+(x*100/3.6)+'%,0,0)';
  }
  function aim(n,turn=true){
    if(n===goal)return;
    const d=n-x;
    if(turn&&Math.abs(d)>.035){
      direction=Math.sign(d);until=performance.now()+145;
    }
    goal=n;
    if(quiet.matches)place(goal);
  }
  function tick(now){
    requestAnimationFrame(tick);
    if(modal.open||document.hidden)return;
    const dt=clamp((now-previous)/1000,0,.048);previous=now;
    if(quiet.matches){
      portrait(10);locks(0);if(grip!==handEnd)pose(handEnd);if(x!==goal)place(goal);
      if(torso.style.transform)torso.style.transform='';return;
    }
    const distance=goal-x;
    if(distance)place(Math.abs(distance)<.003?goal:x+distance*(1-Math.exp(-dt*38)));
    // Anticipate the slide with the gaze. Hair trails the head, then overshoots.
    const facing=now<until?direction:0;
    look+=(facing-look)*(1-Math.exp(-dt*(facing?27:13)));
    const lift=clamp(-distance*1.35-facing*.41,-1,1);
    for(let t=dt;t>0;t-=.008){
      const step=Math.min(.008,t);
      windSpeed+=((lift-wind)*330-windSpeed*18)*step;
      wind+=windSpeed*step;
    }
    swayPhase=(swayPhase+dt*2.4)%(2*Math.PI);
    locks(wind+Math.sin(swayPhase)/9);
    if(now>nextBlink&&Math.abs(look)<.04){
      blinkUntil=now+104;nextBlink=now+3000+Math.random()*2400;
    }
    portrait(now<blinkUntil&&Math.abs(look)<.15?21:10+Math.round(look*10));
    torso.style.transform='translateY('+(.39+.36*Math.sin(now*.0028)).toFixed(2)+'%)';
    if(grip!==handEnd){
      const u=clamp((now-handTime)/handDuration,0,1);
      pose(Math.round(handStart+(handEnd-handStart)*(1-(1-u)**2)));
    }
  }
  function load(pair,id){
    const list=pair||[0],hold=pair?6:0;
    // Take the half step towards the middle when changing between one and two hands.
    const inward=goal>3?-.5:.5;
    aim(pair?clamp(Math.round(goal+inward*.4),1,5):clamp(Math.floor(goal+inward*.4)+.5,.5,5.5));
    offering.innerHTML=list.map((t,i)=>'<div class="held">'+Crystals.mark(t,id+i+1)+'</div>').join('');
    gesture(hold,145);
    if(!loaded||quiet.matches){pose(hold);place(goal)}
    else for(const item of offering.children){
      item.animate?.([{scale:'.1',opacity:0},{scale:'1.1',opacity:1,offset:.72},{scale:'1'}],{duration:164,easing:'ease-out'});
    }
    loaded=true;
  }
  function release(center){
    aim(center,Math.abs(center-goal)>.36);
    return new Promise(resolve=>{
      const start=performance.now();
      function open(now){
        if(!quiet.matches&&Math.abs(goal-x)>.025&&now-start<118){requestAnimationFrame(open);return}
        place(goal);
        gesture(11,136);
        // Keep the original painted gem canvases for the very first falling frame.
        const held=[...offering.querySelectorAll('canvas')];
        offering.replaceChildren();
        resolve(held);
      }
      open(start);
    });
  }
  const body=seer.querySelector('.celebrate');
  const hands=[seer.querySelector('.palms'),offering,seer.querySelector('.fingers')];
  function lift(offsets,ms){
    if(quiet.matches)return Promise.resolve();
    const u=seer.clientWidth/3.6;
    return Promise.all(hands.map(layer=>layer.animate(offsets.map(y=>({
      transform:'translateY('+y*u+'px)'
    })),{duration:ms,easing:'ease-in-out'}).finished.catch(()=>{})));
  }
  function cheer(power){
    if(quiet.matches||!body.animate)return;
    const big=power>1,ms=power?510:245;
    if(power)blinkUntil=performance.now()+205;
    const jump=power?3+power*.8:1.9;
    const tilt=(power%2?1:-1)*(big?7:power?4:1.5);
    body.animate(['none','translateY(2%) scale(1.03,.96)',
      'translateY(-'+jump+'%) rotate('+tilt+'deg)',
      'translateY(1%) rotate('+(-tilt*.38)+'deg)','none'].map(transform=>({transform})),
      {duration:ms,easing:'ease-in-out'});
    lift([0,.04,big?-.36:power?-.2:-.09,0],ms);
    if(!power)return;
    for(let i=0;i<2+power*2;i++){
      const sign=i%2?1:-1,j=Math.floor(i/2);
      const el=document.createElement('span');
      el.className='joy';el.textContent=big&&j%2===0?'♥':'✦';
      el.style.color=el.textContent==='♥'?'#ff8cb4':'#fff895';
      body.append(el);
      const x=sign*(1.15+.22*(j%3)),y=1.05+.28*(j%4);
      const pose=(dx,dy,k)=>'translate(calc(-50% + '+dx+' * var(--u)),calc(-50% - '+dy+' * var(--u))) scale('+k+') rotate('+sign*12+'deg)';
      el.animate([{transform:pose(sign*.75,.63,.1),opacity:0},{transform:pose(x,y,1.05),opacity:1,offset:.46},{transform:pose(x*1.35,y+.52,.35),opacity:0}],
        {duration:530,delay:j*58,fill:'both'}).finished.then(()=>el.remove());
    }
  }
  portrait(10);locks(0);pose(6);requestAnimationFrame(tick);
  return {ready,load,aim,release,cheer,get center(){return x}};
})();
