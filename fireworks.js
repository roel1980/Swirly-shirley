'use strict';
// Particle coordinates are measured in board cells. Each cell has its own
// origin and tint, even if the bomb is close to an edge or the top.
const Stardust=(()=>{
  const sprites=new Map();
  function star(tint,points){
    const key=tint+points;
    if(sprites.has(key))return sprites.get(key);
    const img=document.createElement('canvas');
    img.width=img.height=128;
    const c=img.getContext('2d');
    c.translate(64,64);
    const halo=c.createRadialGradient(0,0,0,0,0,64);
    halo.addColorStop(0,'white');halo.addColorStop(.24,tint+'df');
    halo.addColorStop(.52,tint+'51');halo.addColorStop(1,tint+'00');
    c.fillStyle=halo;c.fillRect(-64,-64,128,128);
    function shape(scale){
      c.save();c.scale(scale,scale);c.beginPath();
      const arc=Math.PI/points;
      for(let j=0;j<2*points;j++){
        const angle=j*arc-Math.PI/2;
        const radius=j%2?(points===5?20:10):(points===5?53:61);
        c.lineTo(radius*Math.cos(angle),radius*Math.sin(angle));
      }
      c.closePath();c.fill();c.restore();
    }
    c.fillStyle=tint;shape(1);
    c.fillStyle='white';shape(points===5?.7:.86);
    sprites.set(key,img);return img;
  }
  function scatter(step,palette,layer){
    const view=document.createElement('canvas'),ctx=view.getContext('2d');
    if(!ctx)return Promise.resolve();
    const scale=Math.min(170,Math.ceil(layer.clientWidth/6*(window.devicePixelRatio||1)));
    view.width=6*scale;view.height=8*scale;view.className='stardust';
    view.setAttribute('aria-hidden','true');layer.append(view);
    const dots=[];
    for(const cell of step.cells){
      const center=cell.id===step.id;
      const count=center?24:12;
      const delay=center?0:Math.hypot(cell.x-step.x,cell.y-step.y)*65;
      const start=Math.random()*Math.PI*2;
      for(let i=0;i<count;i++){
        const a=start+Math.PI*2*(i+.32*Math.random())/count;
        const speed=(.38+Math.random()*.92)*(center?1.52:1);
        const hue=center?palette[1+i%4]:palette[cell.t];
        const radius=i%4===0?.27:i%3===0?.185:.103;
        dots.push({
          x:cell.x+.5,y:7.5-cell.y,
          dx:speed*Math.cos(a)+.21*(cell.x-step.x),
          dy:speed*Math.sin(a)-.24+.21*(step.y-cell.y),
          image:star(hue,i%4===0?5:4),radius,
          start:delay+Math.random()*65,life:455+Math.random()*325,
          turn:(Math.random()-.5)*5,phase:a
        });
      }
    }
    const cx=step.x+.5,cy=7.5-step.y;
    const ring=ctx.createLinearGradient(-1.6*scale,0,1.6*scale,0);
    ['#ff8294','#fff785','#6dffb8','#88deff','#ebaeff'].forEach((col,i)=>ring.addColorStop(i/4,col));
    return new Promise(resolve=>{
      let start;
      function frame(now){
        start??=now;
        const t=now-start;
        if(t>960||document.hidden||!view.isConnected){
          view.remove();resolve();return;
        }
        ctx.setTransform(scale,0,0,scale,0,0);
        ctx.clearRect(0,0,6,8);
        ctx.globalCompositeOperation='lighter';
        if(t<350){
          const p=t/350;
          ctx.save();ctx.translate(cx,cy);ctx.globalAlpha=(1-p)**1.4;
          ctx.beginPath();ctx.arc(0,0,.13+1.67*(1-(1-p)**2),0,Math.PI*2);
          ctx.lineWidth=.11-.098*p;ctx.strokeStyle=ring;ctx.stroke();
          ctx.drawImage(star('#dbfaff',4),-.91,-.91,1.82,1.82);ctx.restore();
        }
        for(const s of dots){
          const u=(t-s.start)/s.life;
          if(u<0||u>=1)continue;
          const d=1-(1-u)**3;
          const glint=.5+.5*Math.cos(u*14+s.phase);
          const size=s.radius*(.59+.59*glint)*(1-u**2);
          ctx.save();
          ctx.translate(s.x+s.dx*d,s.y+s.dy*d+.82*u*u);
          ctx.rotate(s.phase+u*s.turn);
          ctx.globalAlpha=Math.min(1,(1-u)*2.6)*(.58+.42*glint);
          ctx.drawImage(s.image,-size,-size,size*2,size*2);
          ctx.restore();
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }
  return {scatter};
})();
