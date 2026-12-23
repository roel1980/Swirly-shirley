'use strict';
const $=s=>document.querySelector(s),well=$('#well'),pieces=$('#pieces'),fx=$('#fx'),modal=$('#modal'),root=document.body;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),names=['whirlpool','yellow triangle','red square','blue pentagon','green hexagon','rainbow bomb'],colors=['#e6aaff','#ffdf20','#ff4b55','#38bdff','#34fb83','#fff'];
const stone=(t,seed=0)=>Crystals.mark(t,seed);
const vortex=(t,id)=>stone(0)+'<span class="swirl-core">'+stone(t,id)+'</span>';
const clamp=(a,b,c)=>Math.min(c,Math.max(a,b));
function resize(){
  const c=getComputedStyle(root),w=root.clientWidth-2*Math.max(parseFloat(c.paddingLeft),parseFloat(c.paddingRight)),h=root.clientHeight-parseFloat(c.paddingTop)-parseFloat(c.paddingBottom);
  const tall=w<h*.98;
  const coaching=root.classList.contains('teaching');
  const foot=coaching&&tall?Math.ceil($('#lesson').getBoundingClientRect().height)+12:0;
  root.style.setProperty('--foot',foot+'px');
  const u=Math.min((h-foot-6)/(tall?13.99:12.35),w/(tall?6.85:12.75));
  const free=(w-u*6.36)*.5;
  const side=Math.min(u*1.07,free/4.18),gap=Math.min(u*1.36,(free-3.18*side)*.49);
  root.classList.toggle('portraitMode',tall);
  for(const [key,val] of Object.entries({u,side,gap}))root.style.setProperty('--'+key,val+'px')
}
resize();addEventListener('resize',resize);
window.visualViewport?.addEventListener('resize',resize);
let state=Game.start(),best=0,busy=false,pointer=null,aim=-1,cancelTip=0;
let mode=new URLSearchParams(location.search).get('mode')==='flow'?'flow':'classic';
const saveKey=()=>mode==='flow'?'gemix.duo.flow':'gemix.duo';
function loadGame(){
  try{
    const prev=JSON.parse(localStorage.getItem(saveKey()));
    if(prev){state=Game.restore(prev.state);best=prev.best;if(state!==prev.state)save()}
    else if(mode==='classic'){
      const old=JSON.parse(localStorage.getItem('gemix.v3')||localStorage.getItem('gemix.v2'));
      if(old){best=old.best||0}
    }
  }catch{}
}
function save(){
  if(root.classList.contains("teaching"))return;
  try{localStorage.setItem(saveKey(),JSON.stringify({state,best:Math.max(state.score,best)}))}catch{}
}
const cells=[],buttons=[];
for(let i=0;i<48;i++){
  const el=document.createElement('i');if((i+i%12/6|0)%2)el.className='alt';$('#cells').append(el);
  cells[(7-Math.floor(i/6))*6+i%6]=el;
}
for(let x=0;x<6;x++){
  const el=document.createElement('button');el.type='button';
  el.onclick=e=>{if(e.detail===0)play(x)};
  el.onfocus=()=>{if(el.matches(':focus-visible')&&pointer===null)preview(x)};
  el.onblur=()=>{if(pointer===null)clearAim()};
  el.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const size=Game.isSwirl(state)?6:5;buttons[(x+(e.key==='ArrowRight'?1:size-1))%size].focus()}
  };
  $('#input').append(el);buttons.push(el);
}
function place(el,x,y){el.style.left=(x*100/6)+'%';el.style.top=((7-y)*12.5)+'%'}
function piece(t,x,y,id,seed=id){
  const el=document.createElement('div');el.className='piece';el.innerHTML=stone(t,seed);
  el.dataset.id=id;place(el,x,y);pieces.append(el);return el
}
const node=id=>pieces.querySelector('[data-id="'+id+'"]');
const fmt=n=>n.toLocaleString('en-US');
function score(n){
  const goal=Game.target(state.level),progress=Math.min(goal,state.progress+n-state.score);
  const total=fmt(n),record=fmt(Math.max(best,n));
  Night.change(state.level);
  $('#stats').classList.toggle('huge',record.length>9);
  $('#stats').classList.toggle('long',record.length>=7);
  $('#score').textContent=total;$('#best').textContent=record;
  $('#level').textContent='Level '+state.level;
  $('#goal').textContent=fmt(progress)+' / '+fmt(goal);
  $('.levelbox .track').setAttribute('aria-valuemax',goal);
  $('.levelbox .track').setAttribute('aria-valuenow',Math.min(goal,progress));
  Night.intensity(state.perfect&&n===state.score?1:Math.min(1,progress/goal));
}
function tip(t,ms=0){
  clearTimeout(cancelTip);$('#tip').textContent=t;
  if(ms)cancelTip=setTimeout(()=>{$('#tip').textContent=''},ms)
}
function draw(){
  pieces.replaceChildren();score(state.score);
  for(let x=0;x<6;x++){
    let col=state.b[x];
    col.forEach(({t,id},y)=>piece(t,x,y,id));
    cells[42+x].classList.toggle('warn',col.length>=7);
  }
  drawTray();
  tip('')
}
function drawTray(){
  const pair=Game.current(state),next=state.turn===Game.interval()-1?[0]:Game.upcoming(state);
  const describe=duo=>duo.map(t=>names[t]).join(' and ');
  $('#input').classList.toggle('duo',!!pair);
  for(let x=0;x<6;x++){
    const button=buttons[x];
    button.hidden=!!pair&&x===5;
    if(button.hidden)continue;
    const heights=state.b.map(c=>c.length);
    button.setAttribute('aria-label',pair?
      'Columns '+(x+1)+' and '+(x+2)+', heights '+heights[x]+' and '+heights[x+1]+', drop '+describe(pair):
      'Column '+(x+1)+', '+(heights[x]?'on '+names[state.b[x].at(-1).t]:'empty')+', drop whirlpool')
  }
  Mira.load(pair,state.id);
  $('#upcoming').innerHTML=next.map(stone).join('');
  $('#upcoming').setAttribute('aria-label',describe(next));
}
function clearAim(){
  aim=-1;pieces.querySelectorAll('.ghost').forEach(el=>el.remove());
  for(const el of pieces.children)el.classList.remove('hot','cold');
  for(const el of cells)el.classList.remove('aim','land')
}
function preview(x){
  if(busy||modal.open||!Guide.canAim()||state.won||state.over||x===aim||(!Game.isSwirl(state)&&x>4))return;
  clearAim();aim=x;
  if(x<0){tip('Release to cancel');return}
  const y=state.b[x].length,pair=Game.current(state);
  Mira.aim(x+(pair?1:.5));
  const lane=(col,h)=>{for(let j=h;j<8;j++)cells[j*6+col].classList.add('aim')};
  if(pair){
    let danger=false;
    pair.forEach((v,i)=>{
      const col=x+i,h=state.b[col].length;
      lane(col,h);
      cells[h*6+col].classList.add('land');
      piece(v,col,h,'ghost',state.id+1+i).classList.add('ghost');
      if(h>=7)danger=true;
    });
    tip(danger?'Careful, last open cell!':'Columns '+(x+1)+' and '+(x+2)+' · Release')
  }else if(y){
    lane(x,y);
    const g=Game.whirlpoolGroup(state.b,x),ids=new Set(g.map(v=>String(v.id)));
    for(let el of pieces.children)el.classList.add(ids.has(el.dataset.id)?'hot':'cold');
    const ghost=piece(0,x,y,'ghost');
    ghost.classList.add('ghost');
    ghost.innerHTML=vortex(g[0].t,state.id+1);
    tip(g.length+(g.length===1?' gem':' gems')+' · '+names[g[0].t+1])
  }else tip('Choose a column with gems')
}
const loft=$('.loft');
let gripOffset=0;
function at(e){
  const r=well.getBoundingClientRect();
  if(e.clientY<loft.getBoundingClientRect().top-18||e.clientY>r.bottom+22||e.clientX<r.left-14||e.clientX>r.right+14)return -1;
  return Game.position(state,(e.clientX-r.left)/r.width-gripOffset)
}
function aimAt(e){
  const x=at(e);
  preview(x);
  if(x<0)return;
  const r=well.getBoundingClientRect(),pos=6*((e.clientX-r.left)/r.width-gripOffset);
  const half=Game.isSwirl(state) ? .5 : 1,center=x+half;
  Mira.aim(clamp(half,center+(pos-center)*.62,6-half));
}
function cancel(){if(pointer!==null){pointer=null;Crystals.release();clearAim();tip('')}}
for(const input of [$('#input'),loft]){
  input.onpointerdown=e=>{
    if(busy||modal.open||!Guide.canAim()||pointer!==null||e.button!==0)return;
    const r=well.getBoundingClientRect(),offset=(e.clientX-r.left)/r.width-Mira.center/6;
    gripOffset=input===loft&&Math.abs(offset)<.17?offset:0;
    e.preventDefault();Sfx.unlock();pointer=e.pointerId;input.setPointerCapture(pointer);
    Crystals.begin(e,well.clientWidth);aimAt(e)
  };
  input.onpointermove=e=>{if(e.pointerId===pointer){Crystals.move(e);aimAt(e)}};
  input.onpointerup=e=>{
    if(pointer!==e.pointerId)return;
    pointer=null;Crystals.release();const x=at(e);clearAim();
    if(x>=0)play(x);else tip('')
  };
  input.onpointercancel=input.onlostpointercapture=cancel;
  input.oncontextmenu=e=>e.preventDefault();
}
addEventListener('blur',cancel);
function animate(el,frames,duration,easing='ease-out',delay=0){
  if(reduced.matches||!el?.animate)return Promise.resolve();
  return el.animate(frames,{duration,easing,delay,fill:'backwards'}).finished.catch(()=>{})
}
const wait=ms=>new Promise(r=>setTimeout(r,reduced.matches?0:ms));
const translate=(x,y)=>'translate('+x*100+'%,'+y*100+'%)';
function burst(x,y,t,count=12){
  if(reduced.matches)return;
  for(let i=0;i<count;i++){
    let el=document.createElement('div');el.className='spark';place(el,x,y);fx.append(el);
    el.style.setProperty('--hue',t===5?colors[i%5]:colors[t]);
    let a=i*6.28/count,r=.6+Math.random()*.95;
    animate(el,[{transform:'scale(1.3)'},{transform:translate(r*Math.sin(a),r*Math.cos(a))+' scale(.1)',opacity:0}],300+Math.random()*180).then(()=>el.remove())
  }
}
function popup(x,y,text,chain=1){
  const el=document.createElement('div');el.className='pop'+(chain>1?' combo':'');
  el.textContent=text;fx.append(el);
  el.style.left=(x+.5)*100/6+'%';el.style.top=(7.5-y)*100/8+'%';
  const r=fx.getBoundingClientRect(),origin=r.left+r.width*(x+.5)/6;
  const margin=el.offsetWidth*.65+4;
  const drift=(clamp(margin,origin,innerWidth-margin)-origin)+'px';
  const pose=(p,s,a,offset)=>({transform:'translate(-50%,-50%) translate('+drift+','+p+'em) scale('+s+')',opacity:a,offset});
  if(reduced.matches){setTimeout(()=>el.remove(),690);return}
  animate(el,[{transform:'translate(-50%,-50%) scale(.12)',opacity:0,offset:0},
    pose(-.78,1.22,1,.21),pose(-1.06,1,1,.38),pose(-1.58,1,1,.72),pose(-2.28,.82,0,1)],890,'linear').then(()=>el.remove())
}
async function fall(el,amount,gem){
  if(gem){
    el.replaceChildren(gem);
    const rim=well.getBoundingClientRect().top-$('.seer').getBoundingClientRect().bottom;
    const scale=gem.dataset.marble ? .82 : .76;
    const offset=amount+.04+rim/(well.getBoundingClientRect().height/8);
    await animate(el,[
      {transform:translate(0,-offset)+' scale('+scale+')'},
      {transform:translate(0,-offset*.77)+' scale(1)',offset:.24},
      {transform:'translate(0,0) scale(1.055,.94)',offset:.82},
      {transform:'translate(0,-5%) scale(.98,1.02)',offset:.92},
      {transform:'none'}
    ],153+amount*26,'cubic-bezier(.39,0,.8,.76)');
    return;
  }
  if(!amount)return;
  await animate(el,[{transform:translate(0,-amount)},{transform:'scale(1.04,.94)',offset:.8},{transform:'translateY(-5%)',offset:.9},{transform:'none'}],145+amount*26,'cubic-bezier(.42,0,.8,.7)')
}
async function settle(b){
  const animations=[];
  b.forEach((col,x)=>col.forEach((o,y)=>{
    const el=node(o.id),from=7-parseFloat(el.style.top)/12.5;
    place(el,x,y);if(from>y)animations.push(fall(el,from-y))
  }));
  await Promise.all(animations)
}
async function show(step,held,last){
  const {kind,b,x,y,t,id,chain,points}=step;
  if(kind==='duo'){
    await Promise.all(step.drops.map(async (d,i)=>{
      const el=piece(d.t,d.x,d.y,d.id);el.classList.add('live');
      await fall(el,8-d.y,held[i]);
      Sfx.play('tap'+d.t,{x:d.x,rate:i?1.009:.991,delay:i*.013})
    }));
    score(step.score);return;
  }
  if(kind==='swirl'){
    const el=piece(t,x,y,id);el.classList.add('live');
    await fall(el,8-y,held[0]);
    return;
  }
  if(kind==='merge'){
    const core=node(id),cy=step.startY,first=chain===1;
    const run=step.cells.filter(c=>c.id!==id).sort((a,b)=>Math.hypot(a.x-x,a.y-cy)-Math.hypot(b.x-x,b.y-cy));
    if(first)core.innerHTML=vortex(t-1,id);
    core.classList.add('live');
    const duration=first?355:295,stagger=i=>Math.min(290,i*38);
    if(!reduced.matches)Sfx.play('pull',{x,rate:415/(duration+stagger(run.length-1)),gain:first?1:.72});
    await Promise.all(run.map((v,i)=>{
      const el=node(v.id),a=x-v.x,d=v.y-cy;
      return animate(el,[{transform:'scale(1)'},{transform:translate(a*.46+d*.25,d*.46-a*.25)+' scale(.84) rotate(130deg)',offset:.53},{transform:translate(a,d)+' scale(.08) rotate(390deg)',opacity:.4}],duration,'ease-in-out',stagger(i)).then(()=>el.remove())
    }));
    // Show an uncoloured whirlpool until the entire board is at rest.
    // The next colour and its connected neighbours appear together.
    core.innerHTML=stone(0);
    await settle(b);
    burst(x,y,t);
    core.innerHTML=t===5 ? stone(t,id) : vortex(t,id);
    score(step.score);popup(x,y,(chain>1?chain+'×  ':'')+'+'+fmt(points),chain);
    if(!reduced.matches||last){
      const rate=2**([0,3,5,7][chain-1]/12);
      Sfx.play('bloom',{x,rate,gain:first?1:.78});
      if(!first)Sfx.play('chain',{x,rate,delay:.055,gain:.85});
    }
    for(const v of step.targets)node(v.id).classList.add('hot');
    await animate(core,[{transform:'scale(.16) rotate(-70deg)'},{transform:'scale(1.36)',offset:.64},{transform:'scale(1)'}],240);
    if(t<5&&!step.continues){
      // Release a dormant gem. A continuing vortex keeps its centre stone,
      // including while the tutorial waits for the player.
      await wait(240);
      const shell=core.querySelector('[data-marble]'),centre=core.querySelector('.swirl-core');
      await Promise.all([
        animate(shell,[{opacity:1},{opacity:0,transform:'scale(.55)'}],180),
        animate(centre,[{transform:'scale(1)'},{transform:'scale(1.82)'}],180)
      ]);
      core.replaceChildren(centre.firstElementChild);
    }else await wait(100)
  }
  if(kind==='bomb'){
    // Three pulses, each closer to the next, confined to the marble.
    const pulse=(offset,size,brightness,glow)=>({
      offset,transform:'scale('+size+')',
      filter:'brightness('+brightness+') drop-shadow(0 0 '+glow+'px #abedff)'
    });
    if(!reduced.matches)Sfx.play('charge',{x});
    await animate(node(id),[
      pulse(0,1,1,0),pulse(.23,1.12,1.55,7),pulse(.44,.97,.88,1),
      pulse(.64,1.15,1.79,10),pulse(.77,.96,.85,1),
      pulse(.90,1.18,2,13),pulse(.96,.97,1,3),pulse(1,1.2,2.1,14)
    ],790,'linear');
    Sfx.play('burst',{x});
    popup(x,y,'+'+fmt(points));score(step.score);
    const glitter=reduced.matches?Promise.resolve():Stardust.scatter(step,colors,fx);
    await Promise.all(step.cells.map(async cell=>{
      const el=node(cell.id);
      if(!el)return;
      if(cell.id!==id){
        const delay=Math.hypot(cell.x-x,cell.y-y)*65;
        await animate(el,[
          {transform:'scale(1)',filter:'brightness(1)'},
          {transform:'scale(1.09)',filter:'brightness(1.8)',offset:.38},
          {transform:'scale(.16)',filter:'brightness(2)',opacity:0}
        ],128,'ease-out',delay);
      }
      el.remove();
    }));
    await Promise.all([glitter,settle(b)]);
  }
}
async function play(x){
  if(busy||modal.open||state.over||state.won)return;
  clearAim();
  if(Guide.active())return Guide.drop(x);
  const plan=Game.move(state,x,mode);
  if(!plan){
    Mira.aim(x+.5,false);tip('Choose a column with gems',1600);
    animate($('.offering'),[{transform:'translateX(0)'},{transform:'translateX(-2.5%)'},{transform:'translateX(2.5%)'},{transform:'translateX(0)'}],180);
    return
  }
  Sfx.unlock();busy=true;
  const was=state;
  state=plan.next;save();
  const combo=plan.steps.filter(s=>s.kind==='merge').length,bomb=plan.steps.at(-1).kind==='bomb';
  tip(combo?'Whirlpool!':'');
  try{
    const held=await Mira.release(x+(Game.isSwirl(was) ? .5 : 1));
    for(const step of plan.steps)await show(step,held,step===plan.steps.at(-1));
    if(combo&&!bomb)await wait(100)
  }
  finally{
    best=Math.max(best,state.score);
    if(state.won)await advance();
    else {
      draw();
      if(state.over){gameOver();Sfx.play('end',{delay:.12})}
      else if(combo)tip((bomb?'Rainbow bomb! ':combo>1?'Chain of '+combo+'! ':'')+'+'+fmt(state.score-was.score)+' points',2200);
    }
    busy=false;
  }
}
async function advance(){
  busy=true;
  while(state.won){
    await wait(430);
    Sfx.play('level',{delay:reduced.matches?.35:0});
    await levelUp(state.level+1,()=>{
      state=Game.advance(state);save();fx.replaceChildren();draw();
    })
  }
  busy=false;
}
function gameOver(){
  $('#info').textContent=(mode==='flow'?'Flow':'Classic')+' · Level '+state.level+' · Score '+fmt(state.score)+' · Best '+fmt(best);
  modal.showModal();
}
$('#restart').onclick=()=>{
  Sfx.unlock();state=Game.start();save();modal.close();fx.replaceChildren();draw()
};
modal.oncancel=e=>e.preventDefault();
function enterBoard(){
  draw();if(state.over)gameOver();else if(state.won)advance();
}
