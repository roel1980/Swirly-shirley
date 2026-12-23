'use strict';
const Game = (() => {
  const W=6,H=8;
  const target=level=>1500+250*(level-1)*(level+2);
  const interval=()=>3;
  // Every six duos contain four of each shape. Keep the order across
  // whirlpools, level transitions and page reloads, including the preview.
  function bag(){
    const stones=[1,1,1,1,2,2,2,2,3,3,3,3];
    for(let i=stones.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [stones[i],stones[j]]=[stones[j],stones[i]];
    }
    return stones;
  }
  function deal(pending=[]){
    const deck=pending.slice();
    while(deck.length<8)deck.push(...bag());
    const q=Array.from({length:4},()=>deck.splice(0,2));
    return {q,reserve:deck};
  }
  function restore(s){
    if(Array.isArray(s.reserve))return s;
    // Keep previously dealt, current and announced pairs from older saves.
    return {...s,...deal(s.q.slice(0,s.turn+2).flat())};
  }
  function remaining(s){
    return [...s.q.slice(s.turn).flat(),...s.reserve];
  }
  const isSwirl=s=>s.turn===interval();
  const current=s=>isSwirl(s)?null:s.q[s.turn];
  const upcoming=s=>s.q[Math.min(s.turn+1,interval())];
  function position(s,fraction){
    const cell=fraction*W;
    return isSwirl(s)?Math.max(0,Math.min(W-1,Math.floor(cell))):
      Math.max(0,Math.min(W-2,Math.round(cell)-1));
  }
  function layout(level){
    const randomStone=()=>1+Math.floor(Math.random()*3);
    if(level===1)return [[4,2],[3,2,1],[2,1],[3,1,3],[2,2,1,1],[3,2]];
    const count=Math.min(24,16+level);
    const cols=Array.from({length:W},()=>[randomStone(),randomStone()]);
    for(let i=12;i<count;i++){
      const possible=cols.filter(c=>c.length<5);
      const c=possible[Math.floor(Math.random()*possible.length)];
      c.push(randomStone());
    }
    const a=cols[Math.floor(Math.random()*W)];
    a[Math.floor(Math.random()*(a.length-1))]=4;
    return cols;
  }
  function make(level,score,progress,pending){
    const columns=layout(level);
    let id=0;
    return {level,progress,score,b:columns.map(c=>c.map(t=>({t,id:++id}))),id,turn:0,
      ...deal(pending),over:false,won:progress>=target(level),perfect:false};
  }
  function start(){return make(1,0,0)}
  function advance(s){
    if(!s.won)return s;
    return make(s.level+1,s.score,Math.max(0,s.progress-target(s.level)),remaining(s));
  }
  // Every pull uses the same edge-only flood fill. Multiple arms can
  // connect through the landing cell, even if the space below an arm
  // contains a different colour. Each real gem is counted exactly once.
  function connected(b,t,seeds){
    if(!t)return [];
    const seen=new Set(),out=[];
    function add(x,y){
      const o=b[x]?.[y];
      if(o?.t===t&&!seen.has(o.id)){seen.add(o.id);out.push({x,y,...o})}
    }
    for(const {x,y} of seeds)add(x,y);
    for(const {x,y} of out){add(x,y-1);add(x-1,y);add(x+1,y);add(x,y+1)}
    return out;
  }
  const group=(b,x,y)=>connected(b,b[x]?.[y]?.t,[{x,y}]);
  function whirlpoolGroup(b,x){
    const y=b[x].length;
    return connected(b,b[x][y-1]?.t,[{x,y:y-1},{x:x-1,y},{x:x+1,y}]);
  }

  const clone=b=>b.map(c=>c.slice());
  function move(s,x){
    if(s.over||s.won||!Number.isInteger(x)||x<0||x>=W)return null;
    let b=clone(s.b),y=b[x].length,duo=current(s);
    if(y>=H||(!duo&&!y)||(duo&&(x+1>=W||b[x+1].length>=H)))return null;
    const steps=[],n={...s},id=++n.id;
    function frame(kind,data={}){steps.push({kind,...data,b:clone(b),score:n.score})}
    if(duo){
      const drops=duo.map((t,i)=>{
        const col=b[x+i],stone={id:i===0?id:++n.id,t};
        const landing={...stone,x:x+i,y:col.length};
        col.push(stone);
        return landing;
      });
      n.turn++;n.score+=10;
      frame('duo',{drops});
      n.over=drops.some(d=>d.y===H-1);
    }else{
      frame('swirl',{x,y,id,t:0});
      let chain=0,cells=whirlpoolGroup(b,x);
      while(cells.length){
        const old=cells[0].t,startY=y;
        chain++;
        // Each turn starts at 1x and doubles after each evolution.
        // Count only gems pulled off the board, never the centre twice.
        const factor=2**(chain-1);
        const absorbed=cells.filter(o=>o.id!==id).length;
        const points=(50+5*(absorbed-1))*factor;
        n.score+=points;
        const ids=new Set(cells.map(o=>o.id));
        // Compact ALL columns before the next colour is revealed. A gem
        // alongside the falling vortex only counts if still linked at rest.
        b=b.map(col=>col.filter(o=>!ids.has(o.id)));
        y=b[x].length;
        b[x].push({id,t:old+1});
        const linked=old===4?[]:group(b,x,y);
        // The centre is included in linked. A real neighbour is needed;
        // the centre alone must never trigger the next evolution.
        const neighbours=linked.filter(o=>o.id!==id);
        const continues=neighbours.length>0;
        frame('merge',{x,y,startY,chain,factor,cells,id,t:old+1,points,continues,
          targets:continues?neighbours:[]});
        cells=continues?linked:[];
        if(old===4){
          const hit=[];
          for(let i=Math.max(0,x-1);i<=Math.min(W-1,x+1);i++){
            for(let j=Math.max(0,y-1);j<=y+1;j++){
              if(b[i][j])hit.push({x:i,y:j,...b[i][j]});
            }
          }
          const targets=new Set(hit.map(o=>o.id));
          b=b.map(c=>c.filter(o=>!targets.has(o.id)));
          const bonus=300*factor;
          n.score+=bonus;
          frame('bomb',{x,y,id,factor,cells:hit,points:bonus});break;
        }
      }
      n.turn=0;Object.assign(n,deal(remaining(s)));
    }
    n.b=b;
    n.progress+=n.score-s.score;
    n.perfect=b.every(col=>col.length===0);
    n.won=!n.over&&(n.perfect||n.progress>=target(n.level));
    return {next:n,steps}
  }
  return {W,H,group,whirlpoolGroup,start,restore,move,target,interval,advance,current,upcoming,isSwirl,position}
})();
if(typeof module!=='undefined')module.exports=Game;
