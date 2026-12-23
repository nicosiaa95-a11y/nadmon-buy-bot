// Illuminazione differita, occlusione, riflessi, antialias temporale, bagliore e sviluppo finale.
export const ombre = `
uniform sampler2DArrayShadow uSh;uniform mat4 uSM[3];uniform vec4 uSk;uniform vec3 uSt;
float ombra1(int k,vec3 P,vec3 N,float nl,float ph,int n){float tx=uSt[k];vec3 q=P+N*tx*(1.6+2.2*(1.-nl));vec4 c=uSM[k]*vec4(q,1.);vec3 s=c.xyz*.5+.5;s.z-=.00035;float r=(k==0?1.9:1.5)/uSk.w;if(k==0)r=max(r,.028/(tx*uSk.w));float a=0.;for(int i=0;i<n;i++){vec3 v=vogel(i,n,ph);a+=texture(uSh,vec4(s.xy+v.xy*r,float(k),s.z));}return a/float(n);}
float ombra(vec3 P,vec3 N,float nl,float z,float ph){if(uSk.x<=0.)return 1.;int k=z<uSk.x?0:z<uSk.y?1:z<uSk.z?2:3;if(k>2)return 1.;float s=ombra1(k,P,N,nl,ph,k==0?10:7);if(k<2){float e=k==0?uSk.x:uSk.y;float f=smoothstep(e*.88,e,z);if(f>0.)s=mix(s,ombra1(k+1,P,N,nl,ph,7),f);}else s=mix(s,1.,smoothstep(uSk.z*.85,uSk.z,z));return s;}
`;
export const lampade = `
uniform highp usampler2D uGri;uniform highp sampler2D uLu;uniform vec4 uGp;
// ogni luce: posizione+raggio, colore+apertura, direzione+tipo
void lampada(int i,vec3 P,out vec3 L,out vec3 E,out float r){vec4 a=texelFetch(uLu,ivec2(0,i),0),b=texelFetch(uLu,ivec2(1,i),0),c=texelFetch(uLu,ivec2(2,i),0);vec3 d=a.xyz-P;float d2=dot(d,d);r=sqrt(d2);L=d/r;float k=d2/(a.w*a.w);k=sat(1.-k*k);k*=k;float co=dot(-L,c.xyz);float cn=b.w>1.?1.:smoothstep(b.w,mix(b.w,1.,.45),co);if(c.w>0.)cn=max(cn,c.w);E=b.rgb*k*cn/(d2+.06);}
`;
export const luceFS = `
#include <comune>
#include <vista>
#include <atmo>
#include <skyMap>
#include <cielo>
#include <ambiente>
#include <brdf>
#include <ombre>
#include <lampade>
uniform sampler2D uG0,uG1,uG2,uD,uAO,uSSR;uniform vec3 uL,uLc;uniform vec4 uNeb0;uniform float uSs,uNotte,uAmbK;
in vec2 vUv;out vec4 o;
float contatto(vec3 P,vec3 L,float mx,float z,float ph){const int n=9;float s=mx/float(n);for(int i=0;i<n;i++){vec3 q=P+L*s*(float(i)+ph);vec4 c=uVP*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return 1.;float zs=linZ(textureLod(uD,u,0.).r),dz=c.w-zs;if(dz>.012+z*.0012&&dz<.22+z*.004)return 0.;}return 1.;}
void main(){
  prepAmb();ivec2 ip=ivec2(gl_FragCoord.xy);float d=texelFetch(uD,ip,0).r;vec3 P=posW(vUv,min(d,.9999999)),V=normalize(uEye-P);
  if(d>=1.){o=vec4(min(cieloCol(-V,uT,true),vec3(9e3)),1.);return;}
  vec4 g0=texelFetch(uG0,ip,0),g1=texelFetch(uG1,ip,0),g2=texelFetch(uG2,ip,0);vec3 alb=g0.rgb*g0.rgb,N=unpackN(g1);float ro=max(g1.w,.03),me=g2.r,wet=g2.a;int cl=int(g2.g*15.+.5)&7;float em=decI(g2.b);
  float z=dot(P-uEye,-uV_z()),ph=ign(gl_FragCoord.xy+fract(uFr*.61803)*vec2(47.,17.))*6.2831853;
  float ssao=textureLod(uAO,vUv,0.).r,ao=min(g0.a,mix(1.,g0.a,.35)*ssao);ao=min(ao,g0.a*mix(ssao,1.,.35));
  float nv=max(dot(N,V),1e-3),a=ro*ro;vec3 f0=mix(vec3(.04),alb,me),dif=alb*(1.-me);if(wet>.5)f0=max(f0,vec3(.022));
  vec4 vs=visSH(P,N);
  // ---- luce principale: sole di giorno, pianeta di notte
  vec3 c=vec3(0.);float nl=dot(N,uL);float back=0.;vec3 H=normalize(V+uL);
  if(uLc.r+uLc.g+uLc.b>1e-6){float nn=cl==1?sat(nl*.75+.25):sat(nl);float s=0.;if(nl>-.35){s=ombra(P,N,sat(nl),z,ph);if(s>0.&&uSs>0.&&z<45.&&nl>0.)s*=contatto(P+N*.012*(1.+z*.08),uL,.28+z*.01,z,fract(ph));}
    vec3 E=uLc*s;float nls=sat(nl);vec3 spec=vec3(0.);if(nls>0.){float nh=sat(dot(N,H)),vh=sat(dot(V,H));spec=min(dGGX(nh,max(a,.0025))*vSm(nls,nv,a),60.)*fresn(f0,vh)*nls;}
    vec3 df=dif/PI*nn;if(cl==1)df=dif/PI*mix(vec3(nn),vec3(sat(nl*.6+.4),sat(nl*.75+.25),sat(nl*.8+.2)),.7)*.95;
    if(cl==2){float tr=sat(-nl*.8+.2)*(.4+.6*pow(sat(dot(-V,uL)),3.));df+=dif*vec3(1.05,1.15,.45)*tr*.45;}
    c+=E*(df+spec);if(cl==3&&nls>0.){float nh=sat(dot(N,H));c+=E*min(dGGX(nh,.004)*vSm(nls,nv,.05),200.)*(.04+.96*pow(1.-sat(dot(V,H)),5.))*nls;}}
  // ---- lampade
  if(uGp.w>0.){vec2 gc=(P.xz-uGp.xy)*uGp.z;ivec2 gi=ivec2(floor(gc)),gs=textureSize(uGri,0);gs.x/=2;if(gi.x>=0&&gi.y>=0&&gi.x<gs.x&&gi.y<gs.y){uvec4 A=texelFetch(uGri,ivec2(gi.x*2,gi.y),0),B=texelFetch(uGri,ivec2(gi.x*2+1,gi.y),0);float cs=1.;bool prima=true;
    for(int k=0;k<8;k++){uint id=k<4?A[k]:B[k-4];if(id==0u)break;vec3 L,E;float r;lampada(int(id),P,L,E,r);float n1=dot(N,L);if(E.r+E.g+E.b<1e-4)continue;float w=cl==1?sat(n1*.8+.2):sat(n1);
      if(prima&&uSs>0.&&z<26.&&n1>0.){prima=false;cs=contatto(P+N*.015,L,min(.5,r),z,fract(ph));E*=cs;}
      vec3 df=dif/PI*w;if(cl==2)df+=dif*.25*sat(-n1)/PI*3.;c+=E*df*mix(1.,ao,.5);if(n1>0.){vec3 h=normalize(V+L);float al=max(a,.012);c+=E*min(dGGX(sat(dot(N,h)),al)*vSm(sat(n1),nv,al),40.)*fresn(f0,sat(dot(V,h)))*sat(n1);}}}}
  // ---- ambiente
  vec3 am=diffAmb(P,N,vs)*uAmbK;vec3 mb=mix(vec3(ao),vec3(1.)-(1.-ao)/(1.-(1.-ao)*alb*.65+1e-3)*(1.-alb*.55*(1.-ao)),.5);c+=dif*am*clamp(mb,0.,1.);
  if(cl==2)c+=dif*irrad(-N)*visN(vs,-N)*.22*ao;
  vec3 R=reflect(-V,N);R=normalize(mix(R,N,a*a*.6));float vr=visN(vs,R);float so=sat(pow(nv+ao,exp2(-16.*ro-1.))-1.+ao);vec2 ab=envAB(ro,nv);
  vec3 er=envS(R,ro);vec3 ri=(uRimb*(.35+.65*sat(vs.x*1.6))*.9+uRimbG*sat(-R.y)*.5+notteL(P)*.8)*1.1;float ov=smoothstep(.12,.75,vr);ov=mix(ov,1.,smoothstep(.55,.95,R.y)*.5);vec3 sp=mix(ri,er,ov);vec4 sr=textureLod(uSSR,vUv,0.);float ks=smoothstep(.62,.3,ro);sp=mix(sp,sr.rgb,sr.a*ks);
  c+=sp*(f0*ab.x+ab.y)*mix(so,1.,sr.a*ks*.8);
  if(cl==3){float f=.04+.96*pow(1.-nv,5.);vec3 e0=mix(ri,envS(reflect(-V,N),.02),smoothstep(.1,.6,vr));e0=mix(e0,sr.rgb,sr.a*.8);c+=e0*f*so;}
  c+=alb*em;
  // ---- foschia
  float ds=length(P-uEye);float hf=exp(-max(P.y,0.)*uNeb0.y);float fo=1.-exp(-max(0.,ds-uNeb0.z)*uNeb0.x*mix(hf,1.,.35));vec3 fd=normalize(vec3(-V.x,max(-V.y,.03)+.02,-V.z));vec3 fc=textureLod(uEnv,octE(fd),3.2).rgb*uEnvK;c=mix(c,fc*uNeb0.w,fo);
  o=vec4(min(c,vec3(6e3)),1.);
}`.replace('dot(P-uEye,-uV_z())', 'dot(P-uEye,-vec3(uV[0][2],uV[1][2],uV[2][2]))');
export const aoFS = `
#include <comune>
#include <vista>
uniform sampler2D uG1,uD;uniform float uRg;in vec2 vUv;out vec4 o;
vec3 pv(vec2 u){float d=textureLod(uD,u,0.).r;float z=linZ(d);return vec3((u*2.-1.+uJit)*uProj.xy*z,z);}
void main(){ivec2 ip=ivec2(vUv*uRes.xy);float d=texelFetch(uD,ip,0).r;if(d>=1.){o=vec4(1.);return;}vec3 P=pv(vUv);vec3 n=unpackN(texelFetch(uG1,ip,0));vec3 N=vec3(dot(vec3(uV[0][0],uV[1][0],uV[2][0]),n),dot(vec3(uV[0][1],uV[1][1],uV[2][1]),n),-dot(vec3(uV[0][2],uV[1][2],uV[2][2]),n));
 vec3 V=normalize(-P);float rp=min(uRg/(P.z*uProj.y*2.),.18);float nz=ign(gl_FragCoord.xy+uFr*vec2(5.588238)),n2=ign(gl_FragCoord.yx+uFr*3.31+17.);float vis=0.;const int S=3,K=5;
 for(int s=0;s<S;s++){float ph=(float(s)+nz)*PI/float(S);vec2 om=vec2(cos(ph),sin(ph));vec3 D=vec3(om,0.);vec3 oD=D-dot(D,V)*V,ax=normalize(cross(D,V)),pN=N-ax*dot(N,ax);float pl=length(pN)+1e-5;float sg=sign(dot(oD,pN)),cn=sat(dot(pN,V)/pl),nn=sg*acos(cn);
  for(int q=0;q<2;q++){float sd=q==0?-1.:1.;float hc=cos(nn+sd*PI*.5);for(int k=0;k<K;k++){float t=(float(k)+n2)/float(K);t=t*t+.012;vec2 u=vUv+om*vec2(uRes.y/uRes.x,1.)*sd*t*rp;vec3 q3=pv(u)-P;float l=length(q3);float c=dot(q3/max(l,1e-5),V);float w=sat(1.-l/uRg*1.);w=sat(w*2.2);hc=max(hc,mix(cos(nn+sd*PI*.5),c,w));}
   float h=nn+clamp(sd*acos(clamp(hc,-1.,1.))-nn,-PI*.5,PI*.5);vis+=pl*(cn+2.*h*sin(nn)-cos(2.*h-nn))*.25;}}
 vis/=float(S);o=vec4(pow(sat(vis),1.35),0.,0.,1.);}`;
export const aoBlurFS = `
#include <comune>
#include <vista>
uniform sampler2D uA,uD;uniform vec2 uDir;in vec2 vUv;out vec4 o;
void main(){float z=linZ(textureLod(uD,vUv,0.).r);float s=0.,w=0.;for(int i=-2;i<=2;i++){vec2 u=vUv+uDir*float(i);float zz=linZ(textureLod(uD,u,0.).r);float k=exp(-abs(zz-z)/(z*.02+.02))*exp(-float(i*i)*.22);s+=textureLod(uA,u,0.).r*k;w+=k;}o=vec4(s/w,0.,0.,1.);}`;
export const ssrFS = `
#include <comune>
#include <vista>
uniform sampler2D uG1,uG2,uD,uPrev;uniform float uKe;in vec2 vUv;out vec4 o;
void main(){ivec2 ip=ivec2(vUv*uRes.xy);float d=texelFetch(uD,ip,0).r;vec4 g1=texelFetch(uG1,ip,0);if(d>=1.||g1.w>.6){o=vec4(0.);return;}
 vec3 P=posW((vec2(ip)+.5)/uRes.xy,d),N=unpackN(g1),V=normalize(uEye-P);float ro=g1.w;float n1=ign(gl_FragCoord.xy+uFr*vec2(5.588238,3.17)),n2=ign(gl_FragCoord.yx*1.13+uFr*vec2(2.3,7.7)+31.);
 vec3 H=N;{float a=ro*ro;float ct=sqrt((1.-n1*.8)/(1.+(a*a-1.)*n1*.8)),st=sqrt(max(0.,1.-ct*ct)),ph=n2*6.2831853;vec3 up=abs(N.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),X=normalize(cross(up,N)),Y=cross(N,X);H=normalize(X*cos(ph)*st+Y*sin(ph)*st+N*ct);}
 vec3 R=reflect(-V,H);if(dot(R,N)<.01)R=reflect(-V,N);float z0=dot(P-uEye,-vec3(uV[0][2],uV[1][2],uV[2][2]));P+=N*(.008+z0*.0012);
 float mx=min(60.,z0*2.2+14.);vec4 a=uVP*vec4(P,1.),b=uVP*vec4(P+R*mx,1.);if(b.w<.1){float t=(a.w-.1)/(a.w-b.w);b=mix(a,b,t);}
 vec3 s0=vec3(a.xy/a.w*.5+.5,1./a.w),s1=vec3(b.xy/b.w*.5+.5,1./b.w),D=s1-s0;float cut=1.;for(int k=0;k<2;k++){if(D[k]>0.)cut=min(cut,(1.02-s0[k])/D[k]);else if(D[k]<0.)cut=min(cut,(-.02-s0[k])/D[k]);}D*=cut;
 const int S=30;float hit=-1.,tp=0.,zp=1./s0.z,j=ign(gl_FragCoord.xy+uFr*vec2(1.7,9.1)+7.);
 for(int i=0;i<S;i++){float t=(float(i)+j)/float(S);t=t*(.35+.65*t);vec3 s=s0+D*t;float zr=1./s.z,zs=linZ(textureLod(uD,s.xy,0.).r),dz=zr-zs;
  if(dz>0.&&dz<abs(zr-zp)*1.6+.12+zr*.02){float lo=tp,hi=t;for(int k=0;k<5;k++){float m=(lo+hi)*.5;vec3 q=s0+D*m;if(1./q.z>linZ(textureLod(uD,q.xy,0.).r))hi=m;else lo=m;}hit=hi;break;}tp=t;zp=zr;}
 if(hit<0.){o=vec4(0.);return;}vec3 s=s0+D*hit;float dh=textureLod(uD,s.xy,0.).r;if(dh>=1.){o=vec4(0.);return;}vec3 W=posW(s.xy,dh);vec4 pc=uPVP*vec4(W,1.);vec2 pu=pc.xy/pc.w*.5+.5;vec2 e=smoothstep(vec2(0.),vec2(.07),s.xy)*smoothstep(vec2(0.),vec2(.07),1.-s.xy);if(pu.x<0.||pu.y<0.||pu.x>1.||pu.y>1.){o=vec4(0.);return;}
 float ds=length(W-P);float lod=clamp(log2(1.+ro*ro*ds/z0*uRes.y*.28),0.,5.);vec3 c=textureLod(uPrev,pu,lod).rgb;c=min(c,vec3(uKe));o=vec4(c,e.x*e.y);}`;
export const ssrBlurFS = `
#include <comune>
#include <vista>
uniform sampler2D uA,uD,uG1;uniform vec2 uPx;in vec2 vUv;out vec4 o;
void main(){float z=linZ(textureLod(uD,vUv,0.).r);vec4 g=textureLod(uG1,vUv,0.);vec4 s=vec4(0.);float w=0.;float r=mix(.8,2.6,sat(g.w*3.));for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 u=vUv+vec2(x,y)*uPx*r;vec4 c=textureLod(uA,u,0.);float zz=linZ(textureLod(uD,u,0.).r);float k=exp(-abs(zz-z)/(z*.05+.02));vec3 q=c.rgb*c.a;s+=vec4(q,c.a)*k/(1.+lum(c.rgb)*.2);w+=k/(1.+lum(c.rgb)*.2);}o=s.a>0.?vec4(s.rgb/s.a,s.a/w):vec4(0.);}`;
export const taaFS = `
#include <comune>
#include <vista>
uniform sampler2D uC,uH,uD,uG2;uniform float uMix;in vec2 vUv;out vec4 o;
vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 cy(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
vec3 tm(vec3 c){return c/(1.+lum(c)*uMix);}vec3 it(vec3 c){return c/max(1.-lum(c)*uMix,1e-4);}
vec3 cat(vec2 uv,vec2 rs){vec2 p=uv*rs,t=floor(p-.5)+.5,f=p-t;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o2=w2/w;vec2 a=(t-1.)/rs,b=(t+o2)/rs,c=(t+2.)/rs;vec4 r=vec4(0.);
 #define S(x,y,k) r+=vec4(textureLod(uH,vec2(x,y),0.).rgb,1.)*(k);
 S(b.x,a.y,w.x*w0.y)S(a.x,b.y,w0.x*w.y)S(b.x,b.y,w.x*w.y)S(c.x,b.y,w3.x*w.y)S(b.x,c.y,w.x*w3.y)return max(r.rgb/r.a,0.);}
void main(){ivec2 ip=ivec2(gl_FragCoord.xy),mx=ivec2(uRes.xy)-1;vec3 m1=vec3(0.),m2=vec3(0.),c0=vec3(0.),mn=vec3(1e9),mxx=vec3(-1e9);float db=1.;ivec2 bp=ip;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(ip+ivec2(x,y),ivec2(0),mx);vec3 c=yc(tm(texelFetch(uC,q,0).rgb));m1+=c;m2+=c*c;mn=min(mn,c);mxx=max(mxx,c);if(x==0&&y==0)c0=c;float d=texelFetch(uD,q,0).r;if(d<db){db=d;bp=q;}}
 vec2 uv=(vec2(ip)+.5)/uRes.xy;vec2 bu=(vec2(bp)+.5)/uRes.xy;vec4 pc=uPVP*vec4(posW(bu,min(db,.9999999)),1.);vec2 pu=pc.xy/pc.w*.5+.5+(uv-bu);
 // toglie il tremolio dal fotogramma corrente
 m1/=9.;m2/=9.;vec3 sg=sqrt(max(m2-m1*m1,0.));int cl=int(texelFetch(uG2,bp,0).g*15.+.5);bool din=cl>=8;float ga=din?.9:1.25;vec3 lo=max(mn,m1-sg*ga),hi=min(mxx,m1+sg*ga);
 if(pu.x<0.||pu.y<0.||pu.x>1.||pu.y>1.||uFr<1.){o=vec4(it(cy(c0)),1.);return;}vec3 h=yc(tm(cat(pu,uRes.xy)));vec3 ce=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4,v=h-ce,av=abs(v/ex);float mm=max(av.x,max(av.y,av.z));if(mm>1.)h=ce+v/mm;
 float mv=length((pu-uv)*uRes.xy);float k=mix(.07,.16,sat(mv*.05));if(din)k=max(k,.28);k=max(k,1./(uFr+1.));vec3 r=mix(h,c0,k);o=vec4(max(it(cy(r)),0.),1.);}`;
export const giuFS = `
#include <comune>
uniform sampler2D uC;uniform vec2 uPx;uniform float uPrimo,uSo;in vec2 vUv;out vec4 o;
vec3 g(float x,float y){return textureLod(uC,vUv+vec2(x,y)*uPx,0.).rgb;}float kw(vec3 c){return 1./(1.+lum(c)*uSo);}
void main(){vec3 a=g(-2.,2.),b=g(0.,2.),c=g(2.,2.),d=g(-2.,0.),e=g(0.,0.),f=g(2.,0.),h=g(-2.,-2.),i=g(0.,-2.),j=g(2.,-2.),k=g(-1.,1.),l=g(1.,1.),m=g(-1.,-1.),n=g(1.,-1.);
 if(uPrimo>.5){vec3 q0=(a+b+d+e)*.25,q1=(b+c+e+f)*.25,q2=(d+e+h+i)*.25,q3=(e+f+i+j)*.25,q4=(k+l+m+n)*.25;float w0=kw(q0)*.125,w1=kw(q1)*.125,w2=kw(q2)*.125,w3=kw(q3)*.125,w4=kw(q4)*.5;o=vec4((q0*w0+q1*w1+q2*w2+q3*w3+q4*w4)/(w0+w1+w2+w3+w4),1.);}
 else o=vec4(e*.125+(a+c+h+j)*.03125+(b+d+f+i)*.0625+(k+l+m+n)*.125,1.);}`;
export const suFS = `
uniform sampler2D uC,uB;uniform vec2 uPx;uniform float uK;in vec2 vUv;out vec4 o;
void main(){vec3 s=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=textureLod(uC,vUv+vec2(x,y)*uPx,0.).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(mix(textureLod(uB,vUv,0.).rgb,s/16.,uK),1.);}`;
export const finFS = `
#include <comune>
uniform sampler2D uC,uB,uEs;uniform float uEV,uBl,uT,uSat,uCon,uGr,uVi,uSh2;uniform vec3 uTinA,uTinB;uniform vec2 uPx;in vec2 vUv;out vec4 o;
vec3 agx(vec3 c){const mat3 M=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);c=M*c;c=clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);vec3 x2=c*c,x4=x2*x2;return 15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;}
vec3 agxI(vec3 c){const mat3 M=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return M*c;}
void main(){vec2 u=vUv;vec3 e=textureLod(uC,u,0.).rgb;
 // nitidezza adattiva
 if(uSh2>0.){vec3 a=textureLod(uC,u+vec2(uPx.x,0.),0.).rgb,b=textureLod(uC,u-vec2(uPx.x,0.),0.).rgb,c=textureLod(uC,u+vec2(0.,uPx.y),0.).rgb,d=textureLod(uC,u-vec2(0.,uPx.y),0.).rgb;vec3 mn=min(e,min(min(a,b),min(c,d))),mx=max(e,max(max(a,b),max(c,d)));vec3 s=e+(4.*e-a-b-c-d)*uSh2;e=clamp(s,mn*.85,mx*1.12);}
 vec3 b=textureLod(uB,u,0.).rgb;e=mix(e,b,uBl);float av=textureLod(uEs,vec2(.5),0.).r;float ev=uEV*clamp(pow(.18/max(av*uEV,1e-4),.35),.62,1.55);e*=ev;
 float r=length((u-.5)*vec2(1.,.82));e*=mix(1.,smoothstep(1.02,.28,r),uVi);
 vec3 c=agx(e);float l=lum(c);c=pow(max(c,0.),vec3(uCon));l=lum(c);c=l+(c-l)*uSat;c*=mix(uTinA,uTinB,smoothstep(.12,.75,l));c=agxI(c);c=sat3(c);
 float g=h12(gl_FragCoord.xy+fract(uT)*vec2(917.,431.))-.5;c+=g*uGr*(1.-.6*l);c+=(ign(gl_FragCoord.xy)-.5)/255.;o=vec4(c,1.);}`;
export const espFS = `
#include <comune>
uniform sampler2D uC,uP;uniform float uK;in vec2 vUv;out vec4 o;
void main(){float s=0.,w=0.;for(int y=0;y<8;y++)for(int x=0;x<8;x++){vec2 u=(vec2(x,y)+.5)/8.;float k=1.-.6*length(u-.5);s+=log(max(lum(textureLod(uC,u,0.).rgb),1e-5))*k;w+=k;}float a=exp(s/w),p=textureLod(uP,vec2(.5),0.).r;o=vec4(p>0.?mix(p,a,uK):a,0.,0.,1.);}`;
// vetri: riflesso sopra ciò che c'è dietro
export const vetroFS = `
#include <comune>
#include <vista>
#include <atmo>
#include <skyMap>
#include <ambiente>
#include <brdf>
#include <materia>
uniform vec3 uL,uLc;uniform float uNotte;
flat in int vM;flat in vec4 vI;in vec3 vW,vN,vL;in vec2 vUv;in float vAO;flat in float vId;out vec4 o;
void main(){prepAmb();vec3 V=normalize(uEye-vW),N=normalize(dot(vN,vN)<.05?cross(dFdx(vW),dFdy(vW)):vN);if(dot(N,V)<0.)N=-N;Mat m=materiale(vM);
 vec2 q=vW.xz+vW.yy*vec2(.7,1.1);N=normalize(N+vec3(vno(q*1.7)-.5,vno(q*1.3+7.)-.5,vno(q*1.9+3.)-.5)*.035);float nv=sat(dot(N,V));vec3 R=reflect(-V,N);float F=.045+.955*pow(1.-nv,5.);F=mix(F,min(1.,F*1.9+.03),.7);vec4 vs=visSH(vW,N);float vr=visN(vs,R);vec3 e=mix(uRimb*.9+notteL(vW)*.8,envS(R,.0),smoothstep(.12,.6,vr));vec3 H=normalize(V+uL);float nl=dot(N,uL);vec3 s=e*F;if(nl>0.)s+=uLc*min(dGGX(sat(dot(N,H)),.006),300.)*.25*F*nl*smoothstep(.2,.6,vr);
 float sc=.03+.09*(1.-nv);vec3 sp=irrad(N)*visN(vs,N)*.02;o=vec4(s+sp,F+sc);}`;
// aloni delle lampade: dischi additivi
export const aloneVS = `
uniform mat4 uVP;uniform vec3 uEye,uRx,uRy;uniform highp sampler2D uLu;uniform float uKa;out vec2 vP;flat out vec3 vC;
void main(){int i=gl_InstanceID+1;vec4 a=texelFetch(uLu,ivec2(0,i),0),b=texelFetch(uLu,ivec2(1,i),0),c=texelFetch(uLu,ivec2(2,i),0);vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;float d=length(a.xyz-uEye);float r=.42+d*.012;vec3 dir=normalize(uEye-a.xyz);float k=b.w>1.?1.:clamp(dot(dir,c.xyz)*.5+.62,.12,1.);vP=q;vC=b.rgb*uKa*k*smoothstep(170.,70.,d)/(1.+d*.05);gl_Position=uVP*vec4(a.xyz+(uRx*q.x+uRy*q.y)*r+dir*.25,1.);if(a.w<=0.||c.w<0.)gl_Position=vec4(2.);}`;
export const aloneFS = `in vec2 vP;flat in vec3 vC;out vec4 o;void main(){float r=length(vP);if(r>1.)discard;float a=1.-r;o=vec4(vC*(a*a*a*.35+exp(-r*r*38.)*1.6),0.);}`;
export const dbgFS = `
#include <comune>
uniform sampler2D uC,uD;uniform int uM;in vec2 vUv;out vec4 o;
void main(){vec4 c=textureLod(uC,vUv,0.);vec3 r=c.rgb;if(uM==1)r=unpackN(c)*.5+.5;if(uM==2)r=c.aaa;if(uM==3)r=c.rrr;if(uM==4)r=c.rgb/(1.+c.rgb);if(uM==5)r=vec3(c.a);o=vec4(r,1.);}`;
