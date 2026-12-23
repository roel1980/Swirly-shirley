'use strict';
// The title is the only layer accepting input until the first tap.
const Title=(()=>{
 const splash=$('#welcome'),canvas=$('#wishes'),ctx=canvas.getContext('2d');
 const loader=$('#loading'),tube=$('#potion'),orb=$('#loadOrb'),bar=$('#loadingBar');
 const plasma=$('#plasma'),dye=tube.querySelector('canvas').getContext('2d');
 let w,h,finished=false,last=-100,paintTime=-100,done=0,loaded=false;
 const stars=Array.from({length:90},()=>[Math.random(),Math.random(),Math.random()*6.28,Math.random()*1.7+.55]);
 function layout(){
   w=innerWidth;h=innerHeight;
   const d=Math.min(devicePixelRatio,1.5);
   canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0);
   last=-100;
 }
 function sky(t){
   ctx.clearRect(0,0,w,h);
   for(const [x,y,a,s] of stars){
     const glow=.5+.5*Math.sin(t*(.8+s*.45)+a);
     const fire=y>.66;
     const X=x*w+(fire?17*Math.sin(a+t*.59):0);
     const Y=fire?(1.05-((y*3+t*.043)%1)*.52)*h:y*h;
     ctx.fillStyle=fire?'#ffde72':'#e6faff';
     ctx.globalAlpha=glow*(fire?Math.min(1,Math.max(0,(Y/h-.53)*6)):.76);
     ctx.beginPath();ctx.arc(X,Y,s*(.62+glow*.52),0,Math.PI*2);ctx.fill();
     if(fire){ctx.globalAlpha*=.2;ctx.beginPath();ctx.arc(X,Y,s*3,0,Math.PI*2);ctx.fill()}
     else if(s>1.8){ctx.fillRect(X-.65,Y-s*3,1.3,s*6);ctx.fillRect(X-s*2,Y-.65,s*4,1.3)}
   }
   const run=(t+4)%8;
   if(run<1.6&&!reduced.matches){
     const x=w*(.94-run*.45),y=h*(.02+run*.19);
     const tail=ctx.createLinearGradient(x,y,x+w*.12,y-h*.05);
     tail.addColorStop(0,'#fffada');tail.addColorStop(.24,'#adf7ff');tail.addColorStop(1,'#b1acff00');
     ctx.globalAlpha=.87*Math.sin(run*Math.PI/1.6);ctx.strokeStyle=tail;ctx.lineWidth=2;
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w*.12,y-h*.05);ctx.stroke();
   }
   ctx.globalAlpha=1;
 }
 const choices=[...document.querySelectorAll('#modes button')];
 function select(value){
   mode=value;
   for(const button of choices)button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
   $('#rule').textContent=mode==='flow'?'One matching neighbour keeps the swirl going.':'Chain with 4 gems, including the swirl.';
 }
 select(mode);
 for(const button of choices)button.onclick=()=>{
   select(button.dataset.mode);
   const url=new URL(location.href);
   if(mode==='flow')url.searchParams.set('mode','flow');
   else url.searchParams.delete('mode');
   try{history.replaceState(null,'',url)}catch{}
 };
 const start=performance.now(),assets=[$('#village'),$('#wordmark'),orb.firstElementChild];
 const jobs=assets.map(img=>img.decode());
 jobs.push(document.fonts.load('700 26px Lora'),document.fonts.load('700 16px Nunito'),Mira.ready,Sfx.ready);
 for(const job of jobs)Promise.resolve(job).catch(()=>{}).then(()=>done++);
 const minTime=reduced.matches?0:1450;
 function frame(now){
   if(splash.hidden)return;
   if(last<0||(!reduced.matches&&now-last>32)){sky(reduced.matches?0:now/1000);last=now}
   if(!loaded&&now-paintTime>=42){
     paintTime=now;
     const elapsed=now-start,progress=Math.min(1,Math.max(.03,elapsed/Math.max(1,minTime)),done/jobs.length || .03);
     Night.stream(reduced.matches?0:now/1000);dye.drawImage(plasma,0,0);
     tube.style.width=(100*progress)+'%';orb.style.setProperty('--charge',progress);
     bar.setAttribute('aria-valuenow',Math.round(100*progress));
     if(progress>=1||elapsed>12000){
       loaded=true;
       setTimeout(()=>{
         loader.hidden=true;$('#options').hidden=false;
       },reduced.matches?0:215)
     }
   }
   requestAnimationFrame(frame);
 }
 layout();addEventListener('resize',layout);requestAnimationFrame(frame);
 function leave(){
   if(finished)return;
   finished=true;
   removeEventListener('resize',layout);
   Sfx.unlock();Sfx.play('bloom',{gain:.7});
   splash.inert=true;root.classList.remove('atTitle');$('main').inert=false;
   animate(splash,[{opacity:1},{opacity:0}],320).then(()=>{splash.hidden=true;canvas.width=1;canvas.height=1});
 }
 return {leave}
})();

// A short, isolated practice round. No progress from this board is persisted.
const Guide=(()=>{
 const key=()=>mode==='flow'?'shirley.tutorial.flow.1':'shirley.tutorial.1',panel=$('#lesson'),action=$('#proceed'),skip=$('#skip');
 let practice=null,step=0,skipRequested=false,remaining=[],inMotion=false;
 const active=()=>practice!==null;
 const canAim=()=>!active()||step===1||step===2;
 const ladder=$('#ladder');
 ladder.innerHTML=['still-1','still-2','still-3','still-4','plasma'].map(file=>'<img alt="" src="'+file+'.png">').join('<span>›</span>');
 function seen(){try{return localStorage.getItem(key())==='yes'}catch{return false}}
 function lesson(n,title,advice,label){
   step=n;
   $('#chapter').textContent=n+' / 4';
   $('#lessonTitle').textContent=title;
   $('#advice').textContent=advice;
   ladder.hidden=n!==3;
   action.hidden=!label;
   action.textContent=label||'';
   skip.hidden=n===4;
   $('main').inert=n>2;
   for(const el of cells)el.classList.remove('target');
   if(n===1)for(const x of [3,4])cells[24+x].classList.add('target');
   if(n===2)for(const x of [1,2,3])cells[30+x].classList.add('target');
   if(n===2)for(const gem of Game.whirlpoolGroup(state.b,2))node(gem.id).classList.add('hot');
   resize();
   if(label)action.focus({preventScroll:true});
 }
 function start(force){
   Title.leave();loadGame();
   if(!force&&seen()){enterBoard();return}
   practice={state,best};
   best=0;
   state=Game.start();
   state.id=0;
   state.b=[[3,1],[1,4,3,2,1],[2,4,3,2,1],[1,4,3,2],[2,4,3,2],[2,1]]
     .map(c=>c.map(t=>({t,id:++state.id})));
   if(mode==='flow'){
     // Every marked drop reaches the same single square. Landing in
     // the middle touches it below, the other two touch it sideways.
     state.b[1][3].t=1;
     state.b[3][3].t=1;
     state.b[4][3].t=3;
   }
   state.turn=2;state.q[2]=[1,3];
   root.classList.add('teaching');
   panel.hidden=false;
   draw();
   lesson(1,'Drop a pair','Drag Shirley sideways and release over the two glowing spaces. You can also tap the board. The gems stay in order.');
 }
 function finish(){
   if(!active())return;
   if(inMotion){
     skipRequested=true;skip.disabled=true;skip.textContent='Skipping…';return;
   }
   cancel();clearAim();fx.replaceChildren();
   panel.hidden=true;root.classList.remove('teaching');$('main').inert=false;
   state=practice.state;best=practice.best;practice=null;
   busy=false;
   try{localStorage.setItem(key(),'yes')}catch{}
   resize();Mira.aim(3,false);
   enterBoard();
 }
 async function run(steps,x){
   busy=inMotion=true;
   for(const el of cells)el.classList.remove('target');
   action.hidden=true;
   try{
     const held=x===undefined?[]:await Mira.release(x+(step===1?1:.5));
     for(const frame of steps){
       if(skipRequested)break;
       await show(frame,held,frame===steps.at(-1));
     }
   }finally{
     busy=inMotion=false;
     if(skipRequested)finish();
   }
   return active();
 }
 async function drop(x){
   if(busy||!canAim())return;
   // The pair is guided to one landing. Any of the three triangles works.
   if(step===1&&x!==3||step===2&&(x<1||x>3)){
     $('#advice').textContent=step===1?'Tap between the two gold arrows to drop the pair.':'Tap below a gold arrow to pull in all the triangles.';
     Mira.aim(step===1?4:2.5);
     animate($('#lessonTitle'),[{opacity:.4},{opacity:1}],330);
     resize();return
   }
   const plan=Game.move(state,x,mode);
   Sfx.unlock();
   state=plan.next;
   if(step===1){
     if(!await run(plan.steps,x))return;
     draw();
     lesson(2,'Use the swirl','Every 3 pairs, you get a whirlpool. Drop it on a marked triangle. It pulls in matching gems that touch along an edge.');
   }else{
     remaining=plan.steps.slice(2);
     if(!await run(plan.steps.slice(0,2),x))return;
     lesson(3,'Chain reaction',mode==='flow'
       ? 'Once the gems settle, one matching neighbour is enough! The swirl pulls in the whole group connected by edges.'
       : 'See the square inside? It needs 3 more connected squares to keep spinning. A rainbow bomb clears a 3 × 3 area.','Watch the chain');
   }
 }
 action.onclick=async()=>{
   if(busy||!active())return;
   if(step===4){finish();return}
   if(step!==3)return;
   Sfx.unlock();
   if(!await run(remaining))return;
   lesson(4,'Fill the bar','Big groups and chains earn more points. Fill the bar or clear the board to level up. If a gem lands in the top row, it’s game over.','Play');
 };
 skip.onclick=finish;
 $('#playGame').onclick=()=>start(false);
 $('#learn').onclick=()=>start(true);
 return {active,drop,canAim}
})();
