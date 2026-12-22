'use strict';
// Analytic glass spheres. The four uniforms are time (one revolution per
// six seconds), material, and the two tilt angles of the held marble.
const MarbleGlass={
vertex:`#version 300 es
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID&1)==1?1.:-1.,gl_VertexID>=2?1.:-1.);
 gl_Position=vec4(uv,0.,1.);
}`,
fragment:`#version 300 es
precision highp float;
in vec2 uv;
uniform vec4 motion;
out vec4 fragColor;
const float TAU=6.28318530718;
mat2 rot(float w){return mat2(cos(w),sin(w),-sin(w),cos(w));}
float sq(float a){return a*a;}
float bell(float x){return exp(-x*x);}
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
            mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 mat2 m=mat2(1.7,-1.23,1.23,1.7);
 return .53*noise(p)+.28*noise(m*p)+.14*noise(m*m*p)+.05*noise(m*m*m*p);
}
float bolt(vec2 q,float seed){
 float t=q.x;
 float z=seed*31.;
 float arc=.123*sin(t*7.+z)+.103*(noise(vec2(t*21.,z))-.5)+.07*(noise(vec2(t*46.,z))-.5)
          +.04*(noise(vec2(t*91.,z))-.5);
 float d=abs(q.y-arc);
 float b=bell(d/.016)+.48*bell(d/.04)+.19*bell(d/.106);
 float f=abs(q.y-arc-(t-.37)*.83);
 b+=.8*bell(f/.009)*smoothstep(.36,.42,t)*(1.-smoothstep(.49,.65,t));
 return b*smoothstep(.12,.25,t)*(1.-smoothstep(.52,.78,t));
}
vec3 storm(vec2 p,float t){
 vec2 q=p-.03*vec2(cos(4.*t),sin(3.*t));
 float r=length(q);
 float w=4.8*log(.26+r)-6.*t;
 vec2 wind=rot(w)*q;
 float n=fbm(wind*6.4+.9*vec2(sin(4.*t),cos(3.*t)));
 float m=fbm(rot(-2.*t-1.6*r)*wind*14.+2.*n);
 float a=atan(wind.y,wind.x)+.84*(n-.5)+.28*(m-.5);
 float curl=sin(a*3.+.54*sin(2.*a)+1.2*n);
 float edge=pow(.5+.5*curl,3.);
 float detail=.5+.5*sin(a*8.+m*4.+r*5.+sin(t*3.));
 float clouds=clamp(.17+.37*edge+.14*detail+.76*(m-.48)+.45*(n-.5),0.,1.);
 float l=(.11+.87*clouds)*smoothstep(.075,.35,r+.07*(n-.5));
 l*=1.-.6*smoothstep(.54,.91,r);
 vec3 c=vec3(.024,.027,.049)+vec3(.79,.845,.92)*l;
 c+=vec3(.15,.16,.2)*bell((r-.167-.04*(m-.5))/.043)*(.55+.45*curl);
 float k=floor(t*3./TAU);
 float s=fract(t*3./TAU);
 float pulse=bell((s-.24)/.047)+.58*bell((s-.322)/.019);
 if(pulse>.001){
   float b=bolt(rot(1.35+2.32*k-.6*s)*q,k+5.);
   c+=vec3(.55,.79,1.)*pulse*b*1.72;
 }
 return c;
}
vec3 dye(float a){
 vec4 band=vec4(cos(a),sin(a),-cos(a),-sin(a));
 vec4 w=pow(max(band,vec4(0.)),vec4(5.5));
 w/=max(.001,dot(w,vec4(1.)));
 return mat4x3(vec3(1.,.026,.061),vec3(1.,.83,.014),vec3(.025,.96,.285),vec3(.018,.28,1.))*w;
}
vec3 plasma(vec3 start,vec3 ray,float path,float t){
 vec3 sum=vec3(0.);
 float trans=1.;
 for(int j=0;j<12;j++){
   vec3 p=start+ray*(path*(float(j)+.5)/12.);
   float d=length(p);
   vec2 q=p.xy+.138*vec2(sin(4.6*p.z+3.*t+p.y*3.),cos(4.1*p.z+2.*t+p.x*4.));
   float r=length(q);
   vec2 u=rot(-2.*t+4.3*r-1.65*p.z)*q;
   float f=noise(u*5.7+1.6*vec2(sin(2.*t+p.z),cos(3.*t-p.z)));
   float h=noise(rot(t)*u*13.+f*1.8+p.z*2.);
   float a=atan(u.y,u.x)+1.22*(f-.5)+.43*(h-.5)+.47*sin(t*3.+p.z*4.-3.*r);
   float thread=cos(4.*a+.9*sin(2.*a+2.*t)+.67*sin(p.z*6.+t)+f);
   float density=(.043+.41*smoothstep(-.85,.88,thread)+.18*h)*(1.-smoothstep(.5,.8,d));
   float hot=pow(max(0.,thread),8.);
   float filament=bell((thread-.78)/.155);
   vec3 heat=dye(a)*(.48+.72*f+.55*hot)+vec3(.44,.49,.59)*hot*(.42+.58*h);
   heat+=.68*filament*(vec3(.68,.75,.93)+.45*dye(a));
   sum+=trans*density*heat;
   trans*=1.-density;
 }
 return sum*1.18+vec3(.022,.007,.076);
}
void main(){
 float t=motion.x;
 vec2 p=uv/.899;
 float r=length(p),aa=fwidth(r);
 if(r>1.+aa){fragColor=vec4(0.);return;}
 vec3 normal=normalize(vec3(p,sqrt(max(0.,1.-r*r))));
 vec3 ray=refract(vec3(0.,0.,-1.),normal,1./1.492);
 vec3 mid=normal-ray*dot(ray,normal);
 float closest=length(mid);
 float depth=sqrt(max(0.,.578-closest*closest));
 vec3 start=mid-ray*depth;
 float ax=.064*sin(2.*t)+motion.w,ay=.067*cos(t)+motion.z;
 start.yz=rot(ax)*start.yz;ray.yz=rot(ax)*ray.yz;
 start.xz=rot(ay)*start.xz;ray.xz=rot(ay)*ray.xz;
 vec3 inside;
 if(motion.y<.5){
   vec3 point=start+ray*depth*(.65+.54*r);
   inside=storm(point.xy*1.32,t);
 }else inside=plasma(start,ray,2.*depth,t);
 vec3 blue=vec3(.58,.8,1.);
 vec3 col=inside*(1.-.6*smoothstep(.76,.965,r));
 float angle=atan(p.y,p.x);
 vec3 rim=mix(vec3(.24,.34,.55),vec3(.86,.95,1.),.5+.5*cos(angle*2.+1.78));
 col=mix(col,vec3(.035,.05,.12)+inside.bgr*.26,smoothstep(.816,.923,r));
 col+=rim*(.49*bell((r-.887)/.024)+.74*bell((r-.969)/.021)+.52*bell((r-.988)/.009));
 col+=vec3(.58,.82,1.)*bell((r-.8)/.085)*smoothstep(.26,.86,-p.y+.36*p.x);
 vec3 ref=reflect(vec3(0,0,-1),normal);
 vec3 key=normalize(vec3(-.72,.84,.14));
 float soft=max(0.,dot(ref,key));
 col+=vec3(.8,.87,1.)*(.29*pow(soft,5.)+.18*pow(soft,17.));
 vec2 a=rot(-.67)*(p-vec2(-.42,.482));
 float lens=length(vec2(a.x/.29,(a.y+1.02*a.x*a.x)/.116));
 col=mix(col,vec3(.985,1.,1.),(1.-smoothstep(.81,1.08,lens))*.94);
 col+=vec3(.99,1.,1.)*bell(length(p-vec2(-.146,.494))/.045);
 col+=vec3(.85,.96,1.)*.95*bell(length(p-vec2(.482,-.618))/.052);
 col+=vec3(.76,.9,1.)*.69*bell((r-.825)/.026)*smoothstep(.74,.82,p.x-.15*p.y);
 col+=vec3(.64,.8,1.)*.2*pow(max(0.,-ref.y),16.);
 float alpha=1.-smoothstep(1.-aa*.55,1.+aa*.55,r);
 fragColor=vec4(min(col,1.)*alpha,alpha);
}`
};
