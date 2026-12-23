// Atmosfera (tabelle di trasmittanza, diffusione multipla e cielo), nuvole, stelle, nebulosa, pianeta di ghiaccio.
export const atmo = `
const float RG=6360.,RT=6460.;
const vec3 BR=vec3(5.802,13.558,33.1)*1e-3;uniform float uMie;
void mezzo(float h,out vec3 sR,out float sM,out vec3 ex){float dR=exp(-h/8.),dM=exp(-h/1.2)*uMie,dO=max(0.,1.-abs(h-25.)/15.);sR=BR*dR;sM=3.996e-3*dM;ex=sR+vec3(8.396e-3*dM)+vec3(.65,1.881,.085)*1e-3*dO;}
float raySph(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,q=b*b-c;if(q<0.)return -1.;q=sqrt(q);float a=-b-q;return a>0.?a:-b+q;}
vec2 tUV(float h,float mu){return vec2(.5+.5*sign(mu)*sqrt(abs(mu)),sqrt(sat(h/100.)));}
float fR(float c){return 3./(16.*PI)*(1.+c*c);}
float fM(float c){const float g=.8;float k=3./(8.*PI)*(1.-g*g)/(2.+g*g);return k*(1.+c*c)/pow(1.+g*g-2.*g*c,1.5);}
`;
export const trasmFS = `
#include <comune>
#include <atmo>
in vec2 vUv;out vec4 o;
void main(){float x=vUv.x*2.-1.;float mu=sign(x)*x*x,h=vUv.y*vUv.y*100.;vec3 p=vec3(0.,RG+max(h,.001),0.),d=vec3(sqrt(max(0.,1.-mu*mu)),mu,0.);if(raySph(p,d,RG)>0.&&mu<0.){float g=raySph(p,d,RG);}
float t=raySph(p,d,RT);vec3 od=vec3(0.);const int N=40;float dt=t/float(N);for(int i=0;i<N;i++){vec3 q=p+d*(float(i)+.5)*dt;vec3 sR,ex;float sM;mezzo(max(0.,length(q)-RG),sR,sM,ex);od+=ex*dt;}
o=vec4(exp(-od),1.);if(mu<0.&&raySph(p,d,RG)>0.){float b=dot(p,d),c=dot(p,p)-RG*RG;if(b*b-c>0.&&b<0.)o=vec4(0.,0.,0.,1.);}}`;
export const multiFS = `
#include <comune>
#include <atmo>
uniform sampler2D uTr;in vec2 vUv;out vec4 o;
void main(){float mu=vUv.x*2.-1.,h=vUv.y*99.+.01;vec3 S=vec3(sqrt(1.-mu*mu),mu,0.),p=vec3(0.,RG+h,0.);vec3 L2=vec3(0.),f=vec3(0.);const int NS=8;
for(int a=0;a<NS;a++)for(int b=0;b<NS;b++){float th=PI*(float(a)+.5)/float(NS),ph=2.*PI*(float(b)+.5)/float(NS);vec3 d=vec3(sin(th)*cos(ph),cos(th),sin(th)*sin(ph));float w=sin(th)*PI/float(NS)*2.*PI/float(NS);
 float b0=dot(p,d),cg=dot(p,p)-RG*RG,q=b0*b0-cg;bool gr=q>0.&&b0<0.;float t=gr?-b0-sqrt(q):raySph(p,d,RT);float dt=t/20.;vec3 T=vec3(1.);
 for(int i=0;i<20;i++){vec3 x=p+d*(float(i)+.5)*dt;float r=length(x),hh=max(0.,r-RG);vec3 sR,ex;float sM;mezzo(hh,sR,sM,ex);vec3 st=exp(-ex*dt),sc=sR+sM;vec3 ts=textureLod(uTr,tUV(hh,dot(x/r,S)),0.).rgb;vec3 k=(1.-st)/max(ex,vec3(1e-7));L2+=w*T*sc*ts*k/(4.*PI);f+=w*T*sc*k/(4.*PI);T*=st;}
 if(gr){vec3 x=normalize(p+d*t);L2+=w*T*textureLod(uTr,tUV(0.,dot(x,S)),0.).rgb*sat(dot(x,S))*.3/PI;}}
o=vec4(L2/(1.-f),1.);}`;
// cielo in funzione della direzione: v non lineare vicino all'orizzonte
export const skyMap = `
vec2 skyUV(vec3 d){float el=asin(clamp(d.y,-1.,1.))/(PI*.5);float v=.5+.5*sign(el)*sqrt(abs(el));return vec2(atan(d.z,d.x)/(2.*PI)+.5,v);}
vec3 skyDir(vec2 u){float v=u.y*2.-1.,el=sign(v)*v*v*PI*.5,az=(u.x-.5)*2.*PI;return vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));}
`;
export const skyFS = `
#include <comune>
#include <atmo>
#include <skyMap>
uniform sampler2D uTr,uMs;uniform vec3 uS1,uS2,uE1,uE2;in vec2 vUv;out vec4 o;
void main(){vec3 d=skyDir(vUv);d.y=max(d.y,-.12);d=normalize(d);vec3 p=vec3(0.,RG+.06,0.);float b0=dot(p,d),q=b0*b0-(dot(p,p)-RG*RG);float t=raySph(p,d,RT);if(q>0.&&b0<0.)t=min(t,-b0-sqrt(q)+30.);t=min(t,900.);
 vec3 T=vec3(1.),L=vec3(0.);float c1=dot(d,uS1),c2=dot(d,uS2);float p1r=fR(c1),p1m=fM(c1),p2r=fR(c2),p2m=fM(c2);const int N=36;float t0=0.;
 for(int i=0;i<N;i++){float s=(float(i)+1.)/float(N);float t1=t*s*s;float dt=t1-t0;vec3 x=p+d*(t0+dt*.5);t0=t1;float r=length(x),h=max(0.,r-RG);vec3 sR,ex;float sM;mezzo(h,sR,sM,ex);vec3 st=exp(-ex*dt),k=(1.-st)/max(ex,vec3(1e-7));vec3 u=x/r;
  float m1=dot(u,uS1),m2=dot(u,uS2);vec3 a=uE1*(textureLod(uTr,tUV(h,m1),0.).rgb*(sR*p1r+sM*p1m)+textureLod(uMs,vec2(m1*.5+.5,h/100.),0.).rgb*(sR+sM));
  a+=uE2*(textureLod(uTr,tUV(h,m2),0.).rgb*(sR*p2r+sM*p2m)+textureLod(uMs,vec2(m2*.5+.5,h/100.),0.).rgb*(sR+sM));L+=T*a*k;T*=st;}
 o=vec4(L,1.);}`;
// rumore 3D ripetibile: perlin-worley e ottave di worley
export const noise3FS = `
#include <comune>
uniform float uZ;in vec2 vUv;out vec4 o;
vec3 h33(vec3 p,float per){p=mod(p,per);p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float wor(vec3 p,float n){p*=n;vec3 i=floor(p),f=fract(p);float m=1.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 c=vec3(x,y,z);vec3 r=c+h33(i+c,n)-f;m=min(m,dot(r,r));}return 1.-sqrt(m);}
float gra(vec3 p,float n){p*=n;vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);float s=0.;for(int k=0;k<8;k++){vec3 c=vec3(k&1,(k>>1)&1,k>>2);vec3 g=h33(i+c,n)*2.-1.;float w=mix(1.-u.x,u.x,c.x)*mix(1.-u.y,u.y,c.y)*mix(1.-u.z,u.z,c.z);s+=w*dot(g,f-c);}return s;}
void main(){vec3 p=vec3(vUv,uZ);float w1=wor(p,4.)*.625+wor(p,8.)*.25+wor(p,16.)*.125,w2=wor(p,8.)*.625+wor(p,16.)*.25+wor(p,32.)*.125,w3=wor(p,16.)*.75+wor(p,32.)*.25;
 float g=0.,a=1.,f=4.;for(int i=0;i<4;i++){g+=a*gra(p,f);a*=.55;f*=2.;}g=sat(g*.75+.5);float pw=sat((g-(1.-w1))/(w1+1e-3)*.5+w1*.5);o=vec4(mix(g,pw,.75),w1,w2,w3);}`;
// nuvole viste dalla città, in proiezione ottaedrica del cielo superiore
export const nuvoleFS = `
#include <comune>
#include <atmo>
#include <skyMap>
uniform highp sampler3D uNs;uniform sampler2D uTr,uSky;uniform vec3 uS1,uS2,uE1,uE2,uCity;uniform vec4 uCop;uniform vec2 uVen;in vec2 vUv;out vec4 o;
const float H0=1.5,H1=3.7;
float dens(vec3 p,bool det){float h=(length(p)-RG-H0)/(H1-H0);if(h<0.||h>1.)return 0.;vec2 w=p.xz+uVen;
 float cov=texture(uNs,vec3(w*.0115,.13)).r*.62+texture(uNs,vec3(w*.031+.3,.41)).r*.38;cov=sat((cov-(1.-uCop.x))/max(uCop.x,.05)*1.7);if(cov<=0.)return 0.;
 float top=mix(.35,1.,cov);float pr=smoothstep(0.,.09,h)*smoothstep(top,top*.35,h);
 vec3 q=vec3(w.x,(length(p)-RG)*1.0,w.y);vec4 n=texture(uNs,q*.16);float b=n.r*.6+n.g*.4;float d=sat((b*pr-(1.-cov*.85))/(cov*.85+1e-3));
 if(det&&d>0.){vec4 e=texture(uNs,q*.62+.2);float k=e.g*.6+e.b*.4;k=mix(k,1.-k,sat(h*3.));d=sat((d-k*.36*(1.-d))/(1.-k*.36));}
 return d*uCop.y;}
float luceV(vec3 p,vec3 L){float s=0.,st=.09,t=0.;for(int i=0;i<5;i++){t+=st;s+=dens(p+L*t,false)*st;st*=1.85;}return s;}
float hg(float c,float g){return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5));}
vec3 sorg(float od,float c,vec3 E,float d){vec3 r=vec3(0.);float a=1.,b=1.,k=1.;for(int i=0;i<3;i++){float ph=mix(hg(c,-.18*k),hg(c,.72*k),.62);r+=a*E*ph*exp(-od*b);a*=.55;b*=.32;k*=.5;}float pow1=1.-exp(-d*7.);return r*mix(1.,pow1*1.6,.35);}
void main(){vec3 d=hemD(vUv);d.y=max(d.y,.012);d=normalize(d);vec3 p=vec3(0.,RG+.05,0.);float t0=raySph(p,d,RG+H0),t1=raySph(p,d,RG+H1);t1=min(t1,t0+18.);float n=mix(56.,34.,d.y);float dt=(t1-t0)/n;
 float t=t0+dt*ign(gl_FragCoord.xy);vec3 L=vec3(0.);float T=1.,tw=0.,ws=0.;float c1=dot(d,uS1),c2=dot(d,uS2);
 vec3 E1=uE1*textureLod(uTr,tUV(2.2,uS1.y),0.).rgb,E2=uE2*textureLod(uTr,tUV(2.2,uS2.y),0.).rgb;vec3 up=textureLod(uSky,skyUV(vec3(0.,1.,0.)),0.).rgb*1.3,or=textureLod(uSky,skyUV(normalize(vec3(-uS1.x,.25,-uS1.z)+1e-3)),0.).rgb;
 for(int i=0;i<60;i++){if(float(i)>=n||T<.01)break;vec3 x=p+d*t;float de=dens(x,true);if(de>.002){float h=sat((length(x)-RG-H0)/(H1-H0));float ex=de*26.;vec3 s=sorg(luceV(x,uS1)*26.,c1,E1,ex*.05);if(max(uE2.g,0.)>1e-5)s+=sorg(luceV(x,uS2)*26.,c2,E2,ex*.05);s+=(mix(or,up,h)*mix(.5,1.,h)+uCity*(1.-h)*(1.-h))*.22;float a=exp(-ex*dt);L+=T*s*(1.-a);tw+=t*T*(1.-a);ws+=T*(1.-a);T*=a;}t+=dt;}
 // cirri alti e sottili
 float tc=raySph(p,d,RG+8.);vec3 y=p+d*tc;vec2 cu=(y.xz+uVen*2.2)*.012;vec2 wp=vec2(texture(uNs,vec3(cu*.7,.2)).r,texture(uNs,vec3(cu*.7+.4,.6)).r);float ci=texture(uNs,vec3(cu*vec2(.5,1.9)+wp*.28,.77)).r*.6+texture(uNs,vec3(cu*vec2(1.7,5.)+wp*.7,.33)).g*.4;ci=smoothstep(.62-uCop.z*.35,1.02,ci)*uCop.z;
 float phc=mix(hg(c1,.1),hg(c1,.75),.5);vec3 lc=(uE1*textureLod(uTr,tUV(8.,uS1.y),0.).rgb*phc*1.4+uE2*textureLod(uTr,tUV(8.,uS2.y),0.).rgb*mix(hg(c2,.1),hg(c2,.75),.5)*1.4+up*.35);float ac=ci*.55;L+=T*lc*ac;T*=1.-ac;
 // prospettiva aerea sulle nuvole lontane
 float td=ws>0.?tw/ws:tc;float fa=1.-exp(-td*.021);vec3 sk=textureLod(uSky,skyUV(d),0.).rgb;L=mix(L,sk*(1.-T),fa);
 float bas=smoothstep(.0,.07,d.y);o=vec4(mix(sk*0.,L,bas),mix(1.,T,bas));}`;
// nebulosa dipinta con rumore deformato: colori del cielo ufficiale di Nebula Cat
export const nebulaFS = `
#include <comune>
in vec2 vUv;out vec4 o;
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float r=0.;for(int k=0;k<8;k++){vec3 c=vec3(k&1,(k>>1)&1,k>>2);r+=h13(i+c)*mix(1.-f.x,f.x,c.x)*mix(1.-f.y,f.y,c.y)*mix(1.-f.z,f.z,c.z);}return r;}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.52;}return s;}
void main(){vec3 d=hemD(vUv);vec3 ax=normalize(vec3(.55,.62,-.56));float b=dot(d,ax);vec3 q=d*2.3;vec3 w=vec3(fb(q+3.1),fb(q+7.7),fb(q+13.9))-.5;float a=fb(q*1.3+w*2.1),c=fb(q*2.6+w*3.2+5.),e=fb(q*1.9-w*2.6+11.);
 float band=exp(-b*b*5.5);float f1=smoothstep(.42,.85,a)*band,f2=smoothstep(.46,.9,c)*exp(-(b-.18)*(b-.18)*9.),f3=smoothstep(.45,.88,e)*exp(-(b+.2)*(b+.2)*8.);float dk=smoothstep(.45,.7,fb(q*3.4+w*4.+21.));
 vec3 k=vec3(.33,.10,.92)*f1*1.15+vec3(.06,.42,1.)*f2+vec3(.85,.14,.78)*f3*.62+vec3(.05,.06,.2)*band*.5;k+=vec3(.8,.75,1.)*pow(sat(f1*f2*2.2),1.4)*.8;k*=mix(1.,.28,dk*band);
 // polvere di stelle nella fascia
 float st=0.;vec3 g=d*520.;vec3 id=floor(g);float r=h13(id);if(r>.9965-.006*band){vec3 fr=fract(g)-.5;st=smoothstep(.34,.0,length(fr))*(.25+.75*h13(id+9.));}k+=st*vec3(.75,.85,1.)*.7;o=vec4(k,1.);}`;
// composizione del cielo per direzione
export const cielo = `
uniform sampler2D uSky,uNuA,uNuB,uNeb,uTrs;uniform vec3 uS1,uS2,uE1,uE2,uPia;uniform vec4 uCie;uniform float uNuT,uPiaR;
float n3c(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float r=0.;for(int k=0;k<8;k++){vec3 c=vec3(k&1,(k>>1)&1,k>>2);r+=h13(i+c)*mix(1.-f.x,f.x,c.x)*mix(1.-f.y,f.y,c.y)*mix(1.-f.z,f.z,c.z);}return r;}
float fbc(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3c(p);p=p*2.07+vec3(3.1,1.7,5.3);a*=.5;}return s;}
vec3 stelle(vec3 d,float t){vec3 c=vec3(0.);for(int k=0;k<2;k++){float s=k==0?90.:210.;vec3 g=d*s,id=floor(g);float r=h13(id+float(k)*31.);if(r>.975){vec3 of=vec3(h13(id+1.),h13(id+2.),h13(id+3.))*.6+.2;float l=length(fract(g)-of);float m=pow(h13(id+5.),6.)*3.+.25;float tw=.75+.25*sin(t*(2.+r*5.)+r*900.);vec3 kol=mix(vec3(.7,.82,1.),vec3(1.,.86,.7),h13(id+7.)*.8);c+=kol*smoothstep(k==0?.13:.17,.0,l)*m*tw*(k==0?1.:.55);}}return c;}
vec4 pianeta(vec3 d){float c=dot(d,uPia);float r=uPiaR;float cr=cos(r*1.35);if(c<cr)return vec4(0.);vec3 X=normalize(cross(vec3(0.,1.,0.),uPia)),Y=cross(uPia,X);vec2 p=vec2(dot(d,X),dot(d,Y))/sin(r);float q=dot(p,p);vec3 col=vec3(0.);float a=0.;
 vec3 sd=normalize(vec3(dot(uS1,X),dot(uS1,Y),-dot(uS1,uPia)));   // sole nel riferimento del disco (z verso di noi)
 if(q<1.){vec3 n=vec3(p,sqrt(1.-q));float nl=dot(n,sd);vec3 s=vec3(n.x*.94-n.z*.34,n.y*.97+n.x*.2,n.z*.94+n.x*.34);float f=fbc(s*vec3(3.,5.5,3.)+fbc(s*4.)*1.6),g=fbc(s*11.+4.);float cr2=smoothstep(.02,.0,abs(fbc(s*6.+9.)-.5))*.5;
  vec3 ice=mix(vec3(.18,.36,.62),vec3(.78,.9,1.),smoothstep(.32,.68,f*.75+g*.25));ice=mix(ice,vec3(.32,.28,.62),smoothstep(.55,.8,g)*.35);ice*=1.-cr2*.35;float lit=smoothstep(-.12,.35,nl)*max(nl,0.)+smoothstep(-.25,.2,nl)*.05;float rim=pow(1.-n.z,3.);
  col=ice*lit*1.05+vec3(.25,.55,1.)*rim*smoothstep(-.35,.5,nl)*.75+ice*.012;a=smoothstep(1.,.985,q);}
 float gl=exp(-max(sqrt(q)-1.,0.)*13.)*step(1.,q);col+=vec3(.2,.5,1.)*gl*.35*sat(dot(vec3(p/max(sqrt(q),1e-3),0.),sd)*.5+.6);return vec4(col,max(a,0.));}
vec4 nuvole(vec3 d){if(d.y<=.004)return vec4(0.,0.,0.,1.);vec2 u=hemE(d);vec4 a=textureLod(uNuA,u,0.),b=textureLod(uNuB,u,0.);return mix(a,b,uNuT);}
vec3 cieloCol(vec3 d,float t,bool dett){
  vec3 du=normalize(vec3(d.x,max(d.y,.002),d.z));vec3 c=textureLod(uSky,skyUV(d.y<0.?normalize(vec3(d.x,-d.y*.15+.002,d.z)):d),0.).rgb;vec3 tr=textureLod(uTrs,tUV(.06,max(d.y,.0)),0.).rgb;vec4 cl=nuvole(du);
  vec3 bg=vec3(0.);if(uCie.x>0.){float hz=smoothstep(-.02,.22,d.y);bg+=textureLod(uNeb,hemE(du),0.).rgb*uCie.y*hz;if(dett)bg+=stelle(du,t)*uCie.x*hz;}
  vec4 pl=pianeta(du);bg=mix(bg,vec3(0.),pl.a);bg+=pl.rgb*uCie.z;
  float cs=dot(du,uS1);if(dett&&uS1.y>-.06){float sd=smoothstep(.99996,.99999,cs);bg+=uE1*sd*900.*step(pl.a,.5)*(d.y>0.?1.:0.);}
  c+=bg*tr;c=c*cl.a+cl.rgb;return c;}
`;
export const envFS = `
#include <comune>
#include <atmo>
#include <skyMap>
#include <cielo>
uniform vec3 uSuolo;in vec2 vUv;out vec4 o;
void main(){vec3 d=octD(vUv);vec3 c=cieloCol(vec3(d.x,max(d.y,.003),d.z),0.,false);c=min(c,vec3(uCie.w));float g=smoothstep(.0,-.12,d.y);c=mix(c,mix(textureLod(uSky,skyUV(normalize(vec3(d.x,.02,d.z))),0.).rgb*.55,uSuolo,smoothstep(0.,-.35,d.y)),g);o=vec4(c,1.);}`;
export const envMipFS = `
#include <comune>
uniform sampler2D uSrc;uniform float uR;uniform int uN;in vec2 vUv;out vec4 o;
void main(){vec3 N=octD(vUv);vec3 up=abs(N.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),X=normalize(cross(up,N)),Y=cross(N,X);float a=uR*uR;vec3 s=vec3(0.);float w=0.;for(int i=0;i<uN;i++){float u=(float(i)+.5)/float(uN),ph=float(i)*2.39996323+ign(gl_FragCoord.xy)*6.28;float ct=sqrt((1.-u)/(1.+(a*a-1.)*u)),st=sqrt(1.-ct*ct);vec3 H=X*cos(ph)*st+Y*sin(ph)*st+N*ct;vec3 L=reflect(-N,H);float nl=dot(N,L);if(nl>0.){s+=textureLod(uSrc,octE(L),uR*4.5).rgb*nl;w+=nl;}}o=vec4(s/max(w,1e-3),1.);}`;
export const irrFS = `
#include <comune>
uniform sampler2D uSrc;in vec2 vUv;out vec4 o;
void main(){vec3 N=octD(vUv);vec3 s=vec3(0.);float w=0.;for(int i=0;i<256;i++){float y=1.-(float(i)+.5)/128.,r=sqrt(max(0.,1.-y*y)),ph=float(i)*2.39996323;vec3 d=vec3(cos(ph)*r,y,sin(ph)*r);if(d.y<0.)continue;float nl=dot(N,d);if(nl>0.)s+=textureLod(uSrc,octE(d),2.5).rgb*nl;}o=vec4(s*4./256.,1.);}`;
