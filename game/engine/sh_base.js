// Pezzi di shader condivisi.
export const comune = `
#define PI 3.14159265
float sat(float x){return clamp(x,0.,1.);}
vec3 sat3(vec3 x){return clamp(x,0.,1.);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec2 sgn(vec2 v){return vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.);}
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 e=n.y>=0.?n.xz:(1.-abs(n.zx))*sgn(n.xz);return e*.5+.5;}
vec3 octD(vec2 e){e=e*2.-1.;vec3 n=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y);float t=max(-n.y,0.);n.x+=n.x>=0.?-t:t;n.z+=n.z>=0.?-t:t;return normalize(n);}
vec2 hemE(vec3 n){vec2 p=n.xz/(abs(n.x)+abs(n.z)+max(n.y,0.));return vec2(p.x+p.y,p.x-p.y)*.5+.5;}
vec3 hemD(vec2 e){e=e*2.-1.;vec2 p=vec2(e.x+e.y,e.x-e.y)*.5;return normalize(vec3(p.x,1.-abs(p.x)-abs(p.y),p.y));}
vec4 packN(vec3 n,float r){vec2 e=floor(octE(n)*4095.+.5),hi=floor(e/16.),lo=e-hi*16.;return vec4(hi/255.,(lo.x*16.+lo.y)/255.,r);}
vec3 unpackN(vec4 g){vec3 b=floor(g.xyz*255.+.5);float l=floor(b.z/16.);return octD(vec2(b.x*16.+l,b.y*16.+b.z-l*16.)/4095.);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vno(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vno(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float encI(float x){return sat(log2(1.+max(x,0.)*16.)/16.);}
float decI(float x){return (exp2(x*16.)-1.)/16.;}
vec3 vogel(int i,int n,float ph){float r=sqrt((float(i)+.5)/float(n)),a=float(i)*2.39996323+ph;return vec3(cos(a)*r,sin(a)*r,r);}
`;
// uniformi di inquadratura comuni a tutti i passaggi
export const vista = `
uniform mat4 uVP,uIVP,uPVP,uV;uniform vec3 uEye;uniform vec4 uRes;uniform vec2 uJit;uniform float uT,uFr;uniform vec4 uProj;
vec3 posW(vec2 uv,float d){vec4 p=uIVP*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
float linZ(float d){return uProj.z/(d*2.-1.+uProj.w);}
`;
// luce del cielo: irradianza, ambiente speculare e visibilità del cielo nella città
export const ambiente = `
uniform sampler2D uIrr,uEnv,uLm;uniform sampler3D uVis;uniform vec3 uVisO,uVisS,uSolM,uNotM;uniform vec4 uLmP;uniform float uEnvK;
vec3 uRimb,uRimbG;   // luce rimbalzata da muri e suolo (radianza)
vec3 irrad(vec3 N){return textureLod(uIrr,octE(N),0.).rgb;}
void prepAmb(){vec3 u=irrad(vec3(0.,1.,0.));uRimb=(u*.55+uSolM)*vec3(.27,.245,.215)+uNotM;uRimbG=(u*.8+uSolM*1.7)*vec3(.23,.215,.19)+uNotM*.6;}
vec3 notteL(vec3 P){vec2 q=(P.xz-uLmP.xy)*uLmP.zw;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return vec3(0.);return textureLod(uLm,q,0.).rgb*exp(-max(P.y-1.5,0.)*.11);}
vec4 visSH(vec3 P,vec3 N){vec3 q=(P+N*1.1-uVisO)*uVisS;vec3 e=smoothstep(vec3(0.),vec3(.03,.0001,.03),q)*smoothstep(vec3(0.),vec3(.03,.08,.03),1.-q);vec4 v=textureLod(uVis,clamp(q,0.,1.),0.);v.yzw=v.yzw*2.-1.;return mix(vec4(.5,0.,.5,0.),v,e.x*e.y*e.z);}
float visN(vec4 s,vec3 n){return sat(s.x+dot(s.yzw,n));}
vec3 envS(vec3 R,float r){return textureLod(uEnv,octE(R),r*5.).rgb*uEnvK;}
vec3 diffAmb(vec3 P,vec3 N,vec4 vs){float v=visN(vs,N),open=sat(vs.x*1.6);return irrad(N)*v+uRimb*(.35+.65*open)*(1.-v)+uRimbG*open*sat(.5-.5*N.y)+notteL(P)*(.75-.35*N.y);}
`;
export const brdf = `
vec3 fresn(vec3 f0,float c){float p=1.-c;float p2=p*p;return f0+(1.-f0)*(p2*p2*p);}
float dGGX(float nh,float a){float a2=a*a,d=(nh*a2-nh)*nh+1.;return a2/(PI*d*d+1e-7);}
float vSm(float nl,float nv,float a){float a2=a*a;return .5/(nl*sqrt((nv-nv*a2)*nv+a2)+nv*sqrt((nl-nl*a2)*nl+a2)+1e-5);}
vec2 envAB(float r,float nv){vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),q=r*c0+c1;float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;return vec2(-1.04,1.04)*a+q.zw;}
`;
