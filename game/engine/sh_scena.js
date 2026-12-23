// Geometria della città: trasformazione delle istanze, materiali, G-buffer, ombre.
export const istanza = `
layout(location=0) in uvec4 aPos;layout(location=1) in vec4 aNor;layout(location=2) in vec2 aUv;layout(location=3) in vec4 aE;layout(location=4) in uint aId;
uniform highp sampler2D uInst;
vec4 gI0,gI1,gI2,gI3;
void prendi(){int i=int(aId);ivec2 c=ivec2((i&255)*4,i>>8);gI0=texelFetch(uInst,c,0);gI1=texelFetch(uInst,c+ivec2(1,0),0);gI2=texelFetch(uInst,c+ivec2(2,0),0);gI3=texelFetch(uInst,c+ivec2(3,0),0);}
vec3 trasf(vec3 p){vec4 q=vec4(p,1.);return vec3(dot(gI0,q),dot(gI1,q),dot(gI2,q));}
vec3 ruota(vec3 n){return vec3(dot(gI0.xyz,n),dot(gI1.xyz,n),dot(gI2.xyz,n));}
vec3 vento(vec3 w,vec4 e,float t){float k=e.y*e.y;float f=e.z*6.283;return w+k*vec3(sin(t*1.1+w.x*.35+f)*.035+sin(t*3.7+f*3.+w.z)*.012,sin(t*2.9+f*2.)*.012,cos(t*.9+w.z*.35+f)*.03+cos(t*4.1+f*5.+w.x)*.012);}
`;
export const geoVS = `
#include <comune>
#include <istanza>
uniform mat4 uVP;uniform float uT;
flat out int vM;flat out vec4 vI;out vec3 vW,vN,vL;out vec2 vUv;out float vAO;flat out float vId;
void main(){
  prendi();vec3 p=vec3(aPos.xyz);vec3 w=trasf(p);w=vento(w,aE,uT);
  vM=int(aPos.w);vI=gI3;vW=w;vN=normalize(ruota(aNor.xyz));vL=p*length(gI0.xyz);vUv=aUv*gI3.x;vAO=aNor.w;vId=floor(aE.x*255.+.5);
  if(dot(aNor.xyz,aNor.xyz)<.01)vN=vec3(0.);
  gl_Position=uVP*vec4(w,1.);
}`;
// lettura della tabella materiali e campionamento con gradienti espliciti
export const materia = `
uniform highp sampler2D uMat;uniform sampler2DArray uA1,uA2,uN1,uN2;
struct Mat{vec4 a,b,c,d;int fl;};
Mat materiale(int i){Mat m;m.a=texelFetch(uMat,ivec2(0,i),0);m.b=texelFetch(uMat,ivec2(1,i),0);m.c=texelFetch(uMat,ivec2(2,i),0);m.d=texelFetch(uMat,ivec2(3,i),0);m.fl=int(m.c.y+.5);return m;}
vec4 albT(Mat m,vec2 uv,vec2 dx,vec2 dy){if(m.a.y<.5)return vec4(1.);return m.a.y<1.5?textureGrad(uA1,vec3(uv,m.a.x),dx,dy):textureGrad(uA2,vec3(uv,m.a.x),dx,dy);}
vec4 norT(Mat m,vec2 uv,vec2 dx,vec2 dy){if(m.a.w<.5)return vec4(.5,.5,.5,1.);return m.a.w<1.5?textureGrad(uN1,vec3(uv,m.a.z),dx,dy):textureGrad(uN2,vec3(uv,m.a.z),dx,dy);}
#define F_TINTA 1
#define F_FINESTRA 2
#define F_TAGLIO 4
#define F_FOGLIA 8
#define F_LUCIDO 16
#define F_BAGNA 64
#define F_LUCE 128
#define F_NEGOZIO 256
#define F_METALLO 1024
#define F_VETRO 2048
#define F_SCHERMO 4096
#define F_STRISCIA 8192
#define F_MODERNO 16384
#define F_LAVAGNA 32768
`;
export const geoFS = `
#include <comune>
#include <materia>
uniform vec3 uEye;uniform float uT,uWet,uRain,uNotte,uLuciK;uniform vec4 uFin;uniform float uBias;
flat in int vM;flat in vec4 vI;in vec3 vW,vN,vL;in vec2 vUv;in float vAO;flat in float vId;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
vec3 tinta(float p){float r=floor(p/65536.),g=floor((p-r*65536.)/256.),b=p-r*65536.-g*256.;return vec3(r,g,b)/255.;}
void main(){
  Mat m=materiale(vM);vec3 gx=dFdx(vW),gy=dFdy(vW),V=normalize(uEye-vW);float dist=length(uEye-vW);
  vec3 Ng=normalize(cross(gx,gy));vec3 N;vec2 uv=vUv*m.c.z;bool piano=dot(vN,vN)<.05;
  if(piano){ // livello lontano: normale e coordinate dalla geometria
    N=Ng;vec3 l=normalize(cross(dFdx(vL),dFdy(vL)));vec3 a=abs(l);float dz=m.d.w;
    uv=(a.y>a.x&&a.y>a.z?vL.xz:a.x>a.z?vL.zy*vec2(1.,-1.):vL.xy*vec2(1.,-1.))*abs(dz);
  }else{N=normalize(vN);if(!gl_FrontFacing)N=-N;}
  vec2 dx=dFdx(uv)*uBias,dy=dFdy(uv)*uBias;
  if(piano&&m.d.w<=0.){dx=vec2(.3,0.);dy=vec2(0.,.3);uv=vec2(.5);}
  vec4 al=albT(m,uv,dx,dy);
#ifdef TAGLIO
  float cp=max(length(dx),length(dy))*(m.a.y<1.5?1024.:512.);float af=al.a*(1.+max(0.,log2(max(cp,1.)))*.28);if(af<.46)discard;
#endif
  vec3 c=al.rgb*m.b.rgb;float ro=m.b.w,me=m.c.x,em=0.,cls=0.;vec4 nt=norT(m,uv,dx,dy);float h=nt.z;
  if((m.fl&F_TINTA)!=0&&vI.y>0.){vec3 t=tinta(vI.y);c*=t*t*1.35;}
  // rilievo: riferimento tangente ricavato dalle derivate
  if(!piano||m.d.w>0.){vec3 q0=cross(gy,N),q1=cross(N,gx);vec2 ux=dx/uBias,uy=dy/uBias;vec3 T=q0*ux.x+q1*uy.x,B=q0*ux.y+q1*uy.y;float s=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));vec2 e=(nt.xy*2.-1.)*m.c.w;vec3 nn=vec3(e,sqrt(max(.04,1.-dot(e,e))));N=normalize(T*s*nn.x+B*s*nn.y+N*nn.z);}
  float l0=lum(c);ro=clamp(ro+(.35-l0)*.12*step(.3,ro)+(h-.5)*-.1*step(.5,ro),.04,1.);
  float ao=vAO;ao*=mix(1.,smoothstep(-.15,.55,h),m.a.w>.5?.55:0.);
  // finestre abitate
  float sd=vI.z;
  if((m.fl&(F_FINESTRA|F_NEGOZIO))!=0){
    float r=h11(vId*7.31+sd*913.7),r2=h11(vId*3.17+sd*511.3+7.);
    if((m.fl&F_NEGOZIO)!=0){if(uFin.y>0.){em=uFin.y*(1.6+r)*(vId<2.5?.7:1.);c=mix(c,c*vec3(1.,.82,.6),.6);}}
    else if(r<uFin.x&&vId>2.5){float tv=step(.86,r2);vec3 k=mix(mix(vec3(1.,.66,.34),vec3(1.,.82,.6),r2),vec3(.45,.62,1.)*(.7+.3*sin(uT*3.+r*40.)*sin(uT*7.3+r*90.)),tv);c=pow(c,vec3(.7))*k;em=uFin.z*(.55+.9*r2);}
  }
  if((m.fl&F_LUCE)!=0){vec3 e=m.d.rgb;float k=max(e.r,max(e.g,e.b));if(k>0.){em=min(k,30.)*uLuciK;c=mix(al.rgb,vec3(1.),step(20.,k))*e/k;}else{em=uLuciK*1.2;}}
  // bagnato
  float up=sat(N.y*1.6-.5);float w=0.;
  if(uWet>0.){
    bool str=(m.fl&F_BAGNA)!=0;w=uWet*(str?1.:up*.7+.12);float por=str?.52:.3;
    float pn=fbm2(vW.xz*.32)*.75+vno(vW.xz*1.9)*.25;float p=str?smoothstep(.02,.16,uWet*.86-pn-h*.22+.02)*sat(vN.y*8.-7.):0.;
    c*=mix(1.,1.-por,w);c=mix(c,pow(max(c,1e-4),vec3(1.25)),w*.5);ro=mix(ro,ro*.42,w);
    if(p>0.){vec3 Nw=vec3(0.,1.,0.);if(uRain>0.){vec2 g=vW.xz*5.;for(int i=0;i<2;i++){vec2 id=floor(g),f=fract(g)-.5;float t0=fract(uT*1.3+h12(id+float(i)*17.));vec2 of=(h22(id+float(i)*5.)-.5)*.5;vec2 q=f-of;float r=length(q);float wv=sin((r-t0*.55)*42.)*smoothstep(.12,.0,abs(r-t0*.55))*(1.-t0);Nw.xz+=normalize(q+1e-4)*wv*.22*uRain;g=g*1.37+3.1;}}
      N=normalize(mix(N,normalize(Nw),p));ro=mix(ro,.035,p);ao=mix(ao,1.,p*.5);c*=mix(1.,.55,p);w=1.;}
  }
  // vernici e scalature di aliasing speculare
  vec3 nx=dFdx(N),ny=dFdy(N);float kv=min(.25*(dot(nx,nx)+dot(ny,ny)),.18);ro=sqrt(sqrt(sat(ro*ro*ro*ro+kv)));
  if((m.fl&F_FOGLIA)!=0){cls=2.;c*=.85+.4*h11(floor(vId)+sd*77.);}
  if((m.fl&F_LUCIDO)!=0)cls=3.;
  if(em>0.)cls=4.;
  if(dot(N,V)<0.)N=normalize(N+V*(.02-dot(N,V)));
  o0=vec4(sqrt(sat3(c)),sat(ao));o1=packN(N,ro);o2=vec4(me,cls/15.,encI(em),w);
}`;
export const ombraVS = `
#include <istanza>
uniform mat4 uVP;uniform float uT;
#ifdef TAGLIO
flat out int vM;out vec2 vUv;
#endif
void main(){prendi();vec3 w=vento(trasf(vec3(aPos.xyz)),aE,uT);
#ifdef TAGLIO
vM=int(aPos.w);vUv=aUv*gI3.x;
#endif
gl_Position=uVP*vec4(w,1.);gl_Position.z=max(gl_Position.z,-gl_Position.w);}`;
export const ombraFS = `
#ifdef TAGLIO
#include <materia>
flat in int vM;in vec2 vUv;
void main(){Mat m=materiale(vM);vec2 uv=vUv*m.c.z;if(albT(m,uv,dFdx(uv),dFdy(uv)).a<.4)discard;}
#else
void main(){}
#endif`;
