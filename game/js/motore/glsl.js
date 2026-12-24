// Il cuore dello stile: vertici che seguono il mondo curvo, luce morbida con ombre tinte, occlusione cotta, lampioni da una mappa.
import { NP } from './base.js';
export const COMUNE = `precision highp float; precision highp int; precision highp sampler2DShadow; precision mediump sampler2DArray;
uniform float uT,uNotte,uVelo; uniform vec3 uSole,uSoleC,uCie,uOri,uTer,uNebC,uCam; uniform vec4 uNeb,uCur,uOmP,uMappa,uVento,uLago; uniform vec2 uCurD,uSpec; uniform mat4 uOmM;
float s01(float x){return clamp(x,0.,1.);} vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);} vec3 gam(vec3 c){c=max(c,0.);return max(1.055*pow(c,vec3(.416666667))-.055,0.);}
`;
export const VERT = `uniform mat4 modelMatrix,viewMatrix,projectionMatrix; in vec3 position; in vec3 normal;
#ifdef IST
in mat4 instanceMatrix; in vec4 aTinta;
#endif
#ifdef OSSA
in vec4 skinIndex,skinWeight; uniform highp sampler2D uOssa; uniform float uRiga; uniform vec4 uQ;
mat4 osso(float i){int x=int(i+.5)*3,y=int(uRiga+.5);return transpose(mat4(texelFetch(uOssa,ivec2(x,y),0),texelFetch(uOssa,ivec2(x+1,y),0),texelFetch(uOssa,ivec2(x+2,y),0),vec4(0.,0.,0.,1.)));}
#endif
vec3 mondo(vec3 p,out mat3 R,float vento){ // posizione nel mondo e rotazione per le normali
 mat4 M=modelMatrix;
#ifdef IST
 M=M*instanceMatrix;
#endif
#ifdef OSSA
 p=p*uQ.w+uQ.xyz; M=M*(osso(skinIndex.x)*skinWeight.x+osso(skinIndex.y)*skinWeight.y+osso(skinIndex.z)*skinWeight.z+osso(skinIndex.w)*skinWeight.w);
#endif
 vec3 w=(M*vec4(p,1.)).xyz; R=mat3(M);
#ifdef VENTO
 float f=M[3].x*.31+M[3].z*.23; vec2 o=uVento.xy*(sin(uT*1.15+f)*.6+sin(uT*2.3+f*1.7+w.y*.8)*.4)*uVento.z*vento; o+=vec2(sin(uT*3.1+w.x*3.+w.z*2.),cos(uT*2.7+w.z*3.+w.y*2.))*.022*vento*uVento.z; w.xz+=o; w.y-=dot(o,o)*.3;
#endif
 return w;}
vec4 schermo(vec3 w){ // specchio sull'acqua, poi curvatura "a rotolo" lungo lo sguardo
 if(uSpec.x>.5)w.y=uSpec.y-max(w.y-uSpec.y,0.);
 float d=max(dot(w.xz-uCur.xy,uCurD)-uCur.w,0.); w.y-=d*d*uCur.z; return projectionMatrix*(viewMatrix*vec4(w,1.));}
`;
export const LUCE = `uniform highp sampler2DShadow uOm; uniform sampler2D uSuolo,uLamp; uniform vec4 uPunti[${NP}]; uniform vec3 uPuntiC[${NP}]; uniform vec4 uFin[4],uFinS; uniform vec3 uFinC;
float ombra(vec3 w,vec3 N,float nl){ vec3 s=(uOmM*vec4(w+N*.045*(1.2-nl),1.)).xyz; vec2 a=abs(s.xy-.5); float k=max(a.x,a.y); if(k>.497||s.z>1.)return 1.; float e=uOmP.x,z=s.z-uOmP.y,r;
#if OMBRE==0
 r=texture(uOm,vec3(s.xy,z));
#elif OMBRE==1
 vec2 o=vec2(.75,.33)*e; r=.25*(texture(uOm,vec3(s.xy+o,z))+texture(uOm,vec3(s.xy-o,z))+texture(uOm,vec3(s.xy+vec2(-o.y,o.x),z))+texture(uOm,vec3(s.xy+vec2(o.y,-o.x),z)));
#else
 vec2 q=s.xy/e,b=floor(q+.5),f=q+.5-b; b=(b-.5)*e; vec2 w0=4.-3.*f,w1=vec2(7.),w2=1.+3.*f,u0=(3.-2.*f)/w0-2.,u1=(3.+f)/w1,u2=f/w2+2.;
 u0*=e;u1*=e;u2*=e; r=(w0.x*w0.y*texture(uOm,vec3(b+vec2(u0.x,u0.y),z))+w1.x*w0.y*texture(uOm,vec3(b+vec2(u1.x,u0.y),z))+w2.x*w0.y*texture(uOm,vec3(b+vec2(u2.x,u0.y),z))+w0.x*w1.y*texture(uOm,vec3(b+vec2(u0.x,u1.y),z))+w1.x*w1.y*texture(uOm,vec3(b+vec2(u1.x,u1.y),z))+w2.x*w1.y*texture(uOm,vec3(b+vec2(u2.x,u1.y),z))+w0.x*w2.y*texture(uOm,vec3(b+vec2(u0.x,u2.y),z))+w1.x*w2.y*texture(uOm,vec3(b+vec2(u1.x,u2.y),z))+w2.x*w2.y*texture(uOm,vec3(b+vec2(u2.x,u2.y),z)))/144.;
#endif
 return mix(r,1.,smoothstep(.42,.497,k));}
vec3 lampioni(vec3 w,vec3 N){ vec2 q=(w.xz-uMappa.xy)*uMappa.zw; vec4 l=texture(uLamp,q); float h=w.y-(l.a*24.-4.); return l.rgb*l.rgb*7.*uNotte*smoothstep(4.6,1.2,h)*(.62+.38*clamp(N.y+.35,0.,1.));}
vec3 punti(vec3 w,vec3 N){ vec3 r=vec3(0.); for(int i=0;i<${NP};i++){vec4 p=uPunti[i]; if(p.w<=0.)continue; vec3 d=p.xyz-w; float q=dot(d,d)/(p.w*p.w); if(q<1.){float a=(1.-q);r+=uPuntiC[i]*a*a*clamp(dot(N,normalize(d))*.6+.4,0.,1.);}} return r;}
// dentro casa: il sole che passa dalle finestre tonde. Dal punto si risale la luce fino alla parete e si guarda se lì c'è il vetro; il bordo si ammorbidisce con la distanza
vec3 finestre(vec3 w,vec3 N){ float nl=s01(dot(N,uFinS.xyz)*1.25); if(nl<=0.)return vec3(0.); float q=0.; for(int i=0;i<4;i++){vec4 f=uFin[i]; if(f.w==0.)continue; bool z=f.w>0.; float s=z?uFinS.z:uFinS.x,t=(z?f.z-w.z:f.x-w.x)/s; if(t<=.02||t>9.)continue; vec3 p=w+uFinS.xyz*t-f.xyz; vec2 a=z?p.xy:p.zy; float R=abs(f.w),e=.016+.040*t,l=smoothstep(R+e,R-e,length(a)); if(l<=0.)continue; vec2 b=smoothstep(vec2(.016-e*.6),vec2(.020+e*.6),abs(a)); q+=l*mix(1.,b.x*b.y,s01(1.25-t*.16));} return uFinC*(q*nl*uFinS.w);}
// alb: colore (lineare), ao: occlusione cotta, mor: quanto la luce gira attorno (foglie, pelo), vel: velluto sui bordi, luc: lucido
vec3 illumina(vec3 alb,vec3 N,vec3 V,vec3 w,float ao,float mor,float vel,float luc,float tra){
 float nl=dot(N,uSole),d=s01((nl+mor)/(1.+mor)); d=mix(d*d,d,.42+mor*.35); float s=ombra(w,N,s01(nl)); s=mix(s,1.,0.); vec3 q=vec3(ao);
 vec3 amb=mix(uOri,uCie,s01(N.y)); amb=mix(amb,uTer,s01(-N.y)*.85)+uTer*(1.-abs(N.y))*.55; vec3 bo=alb*(1.-ao)*.55; q=ao+(1.-ao)*bo*ao; // il buio degli angoli prende il colore del materiale
 vec3 sole=uSoleC*(d*s); sole+=uSoleC*tra*s*pow(s01(dot(-V,uSole)*.6+.4),2.)*.55*(1.-d);
 if(uFinS.w>0.)sole+=finestre(w,N)*mix(1.,s,.25); vec3 L=sole*mix(1.,ao,.35)+amb*q+(lampioni(w,N)+punti(w,N))*mix(1.,ao,.6); vec3 c=alb*L; float nv=s01(dot(N,V)),f=1.-nv; f*=f;f*=f; c+=vel*f*(uCie*.55+uSoleC*s*.30)*ao*(.35+.65*alb/max(max(alb.r,max(alb.g,alb.b)),.05));
 if(luc>.01){vec3 H=normalize(uSole+V);float e=exp2(luc*7.+1.),nh=s01(dot(N,H)); c+=uSoleC*s*pow(nh,e*2.)*(e+2.)*.035*luc*s01(nl*4.); c+=mix(uOri,uCie,s01(reflect(-V,N).y*.5+.5))*(.04+.6*f)*luc*ao;}
 return c;}
vec3 nebbia(vec3 c,vec3 w){ float d=distance(w.xz,uCam.xz); float k=smoothstep(uNeb.x,uNeb.y,d)*uNeb.z; return mix(c,uNebC,k);}
vec3 tono(vec3 c){ // i colori scelti restano quelli; solo le luci forti si arrotondano verso il chiaro
 vec3 x=max(c,0.),k=vec3(.58),y=mix(x,k+(1.-k)*(1.-exp(-(x-k)/(1.-k))),step(k,x)); float m=max(x.r,max(x.g,x.b)); return mix(y,vec3(max(y.r,max(y.g,y.b))),smoothstep(1.1,3.2,m)*.35);}
`;
