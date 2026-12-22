'use strict';
const Night=(()=>{
 const get=id=>document.getElementById(id),quiet=matchMedia('(prefers-reduced-motion: reduce)');
 const sky=get('curtain'),stars=get('stars'),hills=get('hills'),plasma=get('plasma');
 const air=sky.getContext('2d'),glints=stars.getContext('2d'),c=hills.getContext('2d'),fluid=plasma.getContext('2d');
 let level=0,lights=[],ribbons=[],seed=54,w,h,last=-100,charge=0;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const {sin,cos,PI}=Math;
 function twinkle(ctx,x,y,r){
   ctx.save();ctx.translate(x,y);ctx.scale(r,r);
   ctx.beginPath();ctx.moveTo(0,-1.3);ctx.quadraticCurveTo(.075,-.09,.92,0);
   ctx.quadraticCurveTo(.075,.09,0,1.3);ctx.quadraticCurveTo(-.075,.09,-.92,0);
   ctx.quadraticCurveTo(-.075,-.09,0,-1.3);ctx.fill();ctx.restore()
 }
 function paintLand(){
   c.clearRect(0,0,w,h);
   function grad(y,end,colors){
    const g=c.createLinearGradient(0,y*h,0,end*h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
   }
   function fir(x,y,r){
    c.beginPath();c.moveTo(x,y-r);
    for(let s of [1,-1]){
     for(let j=0;j<20;j++){
       const i=s===1?j:19-j;
       const k=(i+.3)/20,dx=s*r*(.013+.18*k)*(.55+rand()*.45);
       c.lineTo(x+dx*(i%2?.54:1),y-r+r*k);
       c.lineTo(x+dx*(i%2?.8:1.28),y-r+r*(k+.069*rand()));
     }
     if(s>0)c.lineTo(x,y)
    }
    c.fill();
   }
   function ridge(y,amp,phase,fill,trees){
    const pts=[];
    for(let i=0;i<=1050;i++){
      const u=i/1050,v=u*10+phase;
      const shape=.17*sin(4*v)+.12*sin(7.7*v)+.08*cos(13.3*v)+.037*cos(29*v)+.02*sin(88*v)+.04*rand();
      pts.push([u*w,h*(y+amp*(shape+.39*sin(v)-Math.pow(Math.abs(u-.5)*2,3)))])
    }
    c.fillStyle=fill;c.beginPath();c.moveTo(0,h);for(const p of pts)c.lineTo(...p);
    c.lineTo(w,h);c.fill();
    if(trees)for(let i=0;i<1050;i+=1+Math.floor(rand()*3))fir(...pts[i],h*trees*(.14+.86*rand()));
   }
   ridge(.787,.107,1.28,grad(.63,.86,['#352974','#78509f']),0);
   ridge(.832,.082,3.8,grad(.7,.87,['#251961','#563d95']),.016);
   ridge(.862,.064,6.12,grad(.77,.87,['#181446','#2c2770']),.038);
   c.fillStyle=grad(.868,1,['#906cca','#463b96','#181749','#0a0a28']);c.fillRect(0,.868*h,w,.14*h);
   for(let i=0;i<850;i++){
    const u=rand(),v=rand();c.fillStyle=i%3?'#d3c9ff27':'#21174e4a';
    c.fillRect(w*u,h*(.868+.132*v),(.001+.02*rand())*w,rand()*1.7)
   }
   for(let s of [-1,1]){
    c.save();if(s<0){c.translate(w,0);c.scale(-1,1)}
    for(let j=0;j<2;j++){
     c.fillStyle=j?'#070821':'#100f3e';
     const length=w*(j?.187:.268),base=j?.997:.925;
     c.beginPath();c.moveTo(0,h*1.1);c.lineTo(0,h*.75)
     for(let i=0;i<120;i++){
       let u=i/120,x=length*u,y=h*(base-.14*(1-u)**1.5+.003*rand());
       c.lineTo(x,y)
     }
     c.lineTo(length*1.24,h*(base+.007));c.lineTo(0,h*(base+.018));c.fill();
     for(let i=0;i<114;i++){
       let u=rand();
       fir(length*u,h*(base-.135*(1-u)**1.5),h*(.015+rand()*(j?.265:.128)*(1-u)))
     }
    }
    c.restore()
   }
 }
 function setup(){
   w=innerWidth;h=innerHeight;seed=2487;
   const d=Math.min(1.7,devicePixelRatio||1);
   for(let canvas of [stars,hills]){
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    canvas.getContext('2d').setTransform(d,0,0,d,0,0)
   }
   sky.width=Math.min(1040,Math.round(w*.84));sky.height=Math.round(h*sky.width/w);
   lights=Array.from({length:Math.min(850,w*h/1400)},(_,i)=>[rand()*w,rand()*h*.86,.35+rand()**3*1.25,rand()*6.28,i%16===1]);
   paintLand();last=-100;render(performance.now());
 }
 function change(n){
   if(level===n)return;
   level=n;
   const hue=(n-1)*113%360;
   ribbons=[165,268,187].map((v,i)=>{
    const ray=document.createElement('canvas');ray.width=2;ray.height=420;
    const k=ray.getContext('2d'),g=k.createLinearGradient(0,0,0,420);
    for(const [a,shift,o] of [[0,84,0],[.26,62,.07],[.46,35,.29],[.67,12,.54],[.78,0,.92],[.806,1,.78],[.85,10,.23],[1,24,0]]){
     g.addColorStop(a,'hsla('+((v+hue+shift)%360)+',100%,'+(i===1?65:60)+'%,'+o+')')
    }
    k.fillStyle=g;k.fillRect(0,0,2,420);return ray;
   });last=-100;
 }
 function aurora(t){
   const W=sky.width,H=sky.height;
   air.clearRect(0,0,W,H);air.globalCompositeOperation='lighter';
   for(let j=0;j<3;j++){
    air.setTransform(1,0,j===1?.26:-.17,1,0,0);
    for(let i=-Math.floor(H*.28);i<W+H*.27;i++){
     const x=i/W,u=x+(j===1?1.38:j===0?.37:0),p=u*8+t*.09;
     const ripples=sin(p*3.2+t*.29)+.32*sin(p*6.4-t*.15)+.15*cos(p*11+.6*t);
     const y=(j===0?.44:j===1?.46:.305)+.139*cos(7*u+t*.118)+.062*sin(p*1.61)+.022*ripples;
     const length=H*((j===2?.37:.56)+.067*cos(13*u+.34*t)+.02*sin(53*u-t*.17));
     const shimmer=.86+.072*sin(251*u+.56*t)+.047*cos(409*u+.87*t)+.045*sin(788*u+.38*t)+.044*sin(1561*u+.52*t);
     air.globalAlpha=(j===2?.38:.54)*shimmer*(.63+.25*sin(p*1.25+t*.1)+.12*sin(p*4.09));
     air.drawImage(ribbons[j],i,H*y-length*.80,1.06,length);
    }
   }
   air.resetTransform()
 }
 function render(now){
   if(!level||document.hidden||(last>=0&&(quiet.matches||now-last<49)))return;
   last=now;const t=now*.001;
   aurora(t);
   glints.clearRect(0,0,w,h);
   for(const [x,y,size,phase,big] of lights){
    const a=.5+.5*sin(phase+t*(1.1+.2*phase));
    glints.globalAlpha=.23+.75*a;glints.fillStyle=phase<2?'#ffe5ac':'#dfedff';
    if(big){
      glints.shadowColor='#9cefff';glints.shadowBlur=7;
      twinkle(glints,x,y,(2.5+size*3.9)*(.7+.42*a));glints.shadowBlur=0
    }else{
      glints.beginPath();glints.arc(x,y,size,0,PI*2);glints.fill()
    }
   }
   if(charge>0)stream(t);
 }
 // A flowing, four-colour plasma field refracted inside the glass tube.
 const pixels=fluid.createImageData(480,44),rgb=[[255,199,0],[255,17,60],[25,112,255],[0,247,143]];
 function stream(t){
   for(let i=0;i<480;i++){
    let x=i/480,p=x*14-1.6*t,q=sin(x*21+t),s=cos(x*16-t);
    for(let j=0;j<44;j++){
     const y=j/44,a=p+.97*sin(p*1.27+4*y+t)+.36*cos(8*y-7*x+t);
     const v=12+4.4*x-.45*t%4+.52*sin(a)+.21*sin(y*5+s*2-t);
     const k=Math.floor(v),f=(v-k)**2*(3-2*(v-k)),A=rgb[k%4],B=rgb[(k+1)%4];
     const l=64*Math.max(0,1-6*Math.abs(y-.5-.27*sin(a+q)))+20*sin(y*10+q*4);
     const idx=(j*480+i)*4;
     for(let n=0;n<3;n++)pixels.data[idx+n]=A[n]*(1-f)+B[n]*f+l;
     pixels.data[idx+3]=255
    }
   }
   fluid.putImageData(pixels,0,0)
 }
 function intensity(p){
   charge=p;get('ball').style.setProperty('--charge',p);
   get('fill').style.width=(100*p)+'%';
   if(quiet.matches||p>0&&last<0)stream(0)
 }
 function loop(now){render(now);requestAnimationFrame(loop)}
 addEventListener('resize',setup);quiet.addEventListener('change',setup);
 setup();requestAnimationFrame(loop);
 return {change,intensity,stream}
})();

// The ray origin follows the actual crystal centre, including safe area insets.
function levelUp(number,switchBoard){
 const screen=document.querySelector('#flash'),canvas=screen.querySelector('canvas'),text=document.querySelector('#newLevel');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const ctx=canvas.getContext('2d');
 const rays=Array.from({length:96},(_,i)=>[Math.PI*2*(i+Math.random())/96,.002+.064*Math.random()**3,.37+.63*Math.random(),i%3]);
 screen.hidden=false;text.textContent='Level '+number;
 let changed=false,start;
 return new Promise(resolve=>{
   function frame(now){
     start??=now;
     const t=now-start, w=innerWidth,h=innerHeight;
     if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
     const cap=n=>Math.min(1,Math.max(0,n)),out=cap((t-1370)/360);
     const title=cap((t-620)/200);
     const ball=document.getElementById('ball').getBoundingClientRect();
     const x=ball.x+ball.width*.5,y=ball.y+ball.height*.41,R=Math.hypot(w,h);
     ctx.clearRect(0,0,w,h);
     if(!reduce&&t<700){
       const power=cap(t/580);
       ctx.fillStyle='rgba(16,6,56,'+.42*Math.sin(Math.PI*power)+')';ctx.fillRect(0,0,w,h);
       ctx.save();ctx.translate(x,y);
       const radius=(.035+.16*power+.95*power**3)*R;
       ctx.globalCompositeOperation='lighter';
       for(const [angle,width,speed,tone] of rays){
         const len=radius*speed*(2.15+.18*Math.sin(angle*11+now*.026));
         ctx.save();ctx.rotate(angle+.17*power);ctx.beginPath();
         ctx.moveTo(0,0);ctx.lineTo(len,-width*len);ctx.lineTo(len,width*len);ctx.closePath();
         const g=ctx.createLinearGradient(0,0,len,0);
         g.addColorStop(0,'#ffffff');g.addColorStop(.47,['#ffce61aa','#91fffacd','#deaaffc9'][tone]);g.addColorStop(1,'#ffffff00');
         ctx.fillStyle=g;ctx.fill();ctx.restore()
       }
       const light=ctx.createRadialGradient(0,0,0,0,0,radius);
       light.addColorStop(0,'white');light.addColorStop(.32,'#ffffe8e8');light.addColorStop(.62,'#9b8cff77');light.addColorStop(1,'#8188ff00');
       ctx.fillStyle=light;ctx.fillRect(-R,-R,2*R,2*R);
       ctx.strokeStyle='#fffbdd';ctx.lineWidth=R*.006;
       ctx.beginPath();ctx.arc(0,0,radius*.61,0,Math.PI*2);ctx.stroke();ctx.restore();
     }
     ctx.globalAlpha=(reduce?cap(t/450):cap((t-426)/205))*(1-out);
     ctx.fillStyle=reduce?'#1f1544':'white';ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
     if(t>=632&&!changed){changed=true;switchBoard()}
     text.style.opacity=title*(1-out);text.style.color=reduce?'#fff5b4':'';
     text.style.transform=reduce?'none':'scale('+(1+.55*(1-title)**3+.03*out)+')';
     if(t>=1730){screen.hidden=true;resolve()}else requestAnimationFrame(frame)
   }
   requestAnimationFrame(frame)
 })
}
