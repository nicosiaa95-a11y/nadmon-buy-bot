// Cielo, aurore, pianeta, galassia, meteore; lago con vortici luminosi; cascate; pulviscolo.
import * as T from '../../vendor/three.js';
import { U, GLSL } from '../core/gfx.js';
import { GRID, LAKE } from './map.js';
import { rng } from '../core/util.js';
const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
export const SKYF = /* glsl */`
uniform vec4 uPlanet;uniform sampler2D uRock;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n2(p)*.5+n2(p*2.1+3.)*.27+n2(p*4.3+7.)*.15+n2(p*8.7)*.08;}
vec3 stars(vec3 d){vec3 c=vec3(0.);vec2 q=vec2(atan(d.z,d.x)*2.,d.y*3.2);
 for(int i=0;i<2;i++){float s=i==0?26.:58.;vec2 g=q*s,id=floor(g);float r=h1(id+float(i)*31.);if(r>.82){vec2 o=vec2(h1(id+3.),h1(id+9.))*.7+.15;float D=length((g-id-o)*vec2(max(.25,sqrt(1.-d.y*d.y)),1.));float tw=.65+.35*sin(uTime*(1.+r*3.)+r*90.);c+=mix(vec3(.6,.7,1.6),vec3(1.4,.9,1.5),h1(id+5.))*smoothstep(.16*(r-.6),0.,D)*tw*(i==0?2.6:1.2);}}return c;}
vec3 galaxy(vec3 d){ // spirale come nel banner
 vec3 a=normalize(vec3(-.42,.62,-.66)),x=normalize(cross(vec3(0,1,0),a)),y=cross(a,x);float f=dot(d,a);if(f<.6)return vec3(0.);vec2 p=vec2(dot(d,x),dot(d,y))/f;p=mat2(.88,-.47,.47,.88)*p;p.y*=2.1;float r=length(p)*3.1,t=atan(p.y,p.x);
 float arm=.5+.5*cos(2.*t-log(r+.05)*5.2+.3);float n=fb(p*9.+3.);vec3 c=mix(vec3(.25,.35,1.5),vec3(1.2,.25,1.1),smoothstep(.2,.9,n))*pow(arm,2.2)*exp(-r*2.3)*(.35+n*1.3);c+=vec3(1.5,1.25,1.5)*exp(-r*r*22.)*1.1;return c*1.25;}
vec3 nebula(vec3 d){float b=dot(d,normalize(vec3(.45,.55,.7)));vec2 q=vec2(atan(d.z,d.x)*1.4,d.y*2.);float n=fb(q*2.2+1.7),m=fb(q*5.+n*2.);float k=exp(-b*b*7.)*smoothstep(.02,.3,d.y);return (vec3(.05,.16,.62)*smoothstep(.45,.85,m)+vec3(.38,.06,.62)*smoothstep(.5,.8,n))*k*.85;}
vec3 aurora(vec3 d,float en){if(en<.01||d.y<.02)return vec3(0.);vec3 c=vec3(0.);float az=atan(d.x,-d.z);
 for(int i=0;i<4;i++){float fi=float(i),st=clamp(en*4.6-fi*.8,0.,1.);if(st<=0.)break;float ph=az*(1.7+fi*.35)+fi*2.1;
 float base=.13+fi*.115+.085*sin(ph+uTime*.10+fi)+.045*sin(ph*2.7-uTime*.17)+.02*sin(ph*6.1+uTime*.31);float hgt=d.y-base;if(hgt<-.03)continue;
 float ray=.30+.95*n2(vec2(az*30.+fi*9.,uTime*.30+fi))*(.45+.55*n2(vec2(az*95.,fi+uTime*.1)));float body=smoothstep(-.022,.006,hgt)*exp(-max(hgt,0.)*(7.5-fi*.7)/(.55+ray));
 float win=.35+.65*smoothstep(.15,.75,n2(vec2(az*1.9+fi*3.3,uTime*.045+fi)));
 vec3 col=mix(vec3(.02,.78,1.05),vec3(.62,.05,1.15),smoothstep(-.005,.095,hgt));col=mix(col,vec3(.20,.03,.62),smoothstep(.10,.34,hgt));c+=col*body*(.16+ray*.95)*win*st*(.72-fi*.10);}
 return c*(.35+.75*en);}
vec4 planet(vec3 d,vec3 a,float r){float b=dot(d,a);float s2=1.-b*b;if(b<0.||s2>r*r*2.2)return vec4(0.);float s=sqrt(max(s2,0.))/r;vec3 g=vec3(.55,.20,1.35)*exp(-max(s-1.,0.)*9.)*.55;if(s>1.)return vec4(g*smoothstep(1.48,1.,s),0.);
 vec3 x=normalize(cross(vec3(.25,1,.1),a)),y=cross(a,x);vec2 p=vec2(dot(d,x),dot(d,y))/r;float z=sqrt(max(0.,1.-dot(p,p)));vec3 n=vec3(p,z);float lat=p.y+.16*fb(vec2(p.x*2.5+uTime*.006,p.y*5.))-.05;float bd=fb(vec2(lat*9.,p.x*.9+uTime*.004));
 vec3 c=mix(vec3(.12,.035,.42),vec3(.62,.26,1.30),smoothstep(.3,.7,bd));c=mix(c,vec3(.95,.62,1.6),smoothstep(.66,.8,bd)*.7);float l=smoothstep(-.35,.55,dot(n,normalize(vec3(.55,.6,.5))));c*=.16+l*1.05;c+=vec3(.7,.35,1.6)*pow(1.-z,3.)*(.25+l*.8);return vec4(c,smoothstep(1.,.985,s));}
vec3 skyAll(vec3 d){vec3 c=skyGrad(d);float hi=smoothstep(.0,.16,d.y);c+=(stars(d)+nebula(d))*hi+galaxy(d)*hi;c+=aurora(d,uAurora);
 vec4 p=planet(d,normalize(uPlanet.xyz),uPlanet.w);c=mix(c+p.rgb*(1.-p.a),p.rgb,p.a);vec3 ma=normalize(vec3(.93,.50,-.36));vec4 m=planet(d,ma,.022);c=mix(c+m.rgb*(1.-m.a)*.4,m.rgb*vec3(1.1,1.2,1.1),m.a);
 float cl=fb(vec2(atan(d.z,d.x)*3.5+uTime*.004,d.y*13.));c+=vec3(.12,.055,.30)*smoothstep(.45,.8,cl)*exp(-abs(d.y-.05)*15.)*1.3;
 float t=mod(uTime,11.)/1.2;if(t<1.){float k=floor(uTime/11.);vec2 q=vec2(atan(d.x,-d.z),d.y),s=vec2(h1(vec2(k,2.))*3.-1.5,.62-h1(vec2(k,5.))*.2),v=normalize(vec2(-1.,-.42));vec2 r=q-s-v*t*.7;float al=dot(r,-v),ac=abs(dot(r,vec2(-v.y,v.x)));c+=vec3(1.2,1.1,1.8)*smoothstep(.004,0.,ac)*step(0.,al)*exp(-al*11.)*sin(t*3.14)*1.6;}
 return c;}`;
export function makeSky() {
  const m = new T.Mesh(new T.SphereGeometry(500, 32, 20), new T.ShaderMaterial({ uniforms: { ...U }, side: T.BackSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: GLSL + SKYF + `varying vec3 d;void main(){gl_FragColor=vec4(skyAll(normalize(d)),1.);\n${OUT}\n}` }));
  m.renderOrder = -10; m.frustumCulled = false; return m;
}
// Altezza del terreno come texture: l'acqua sa quanto è profonda in ogni punto
export function heightTexture(H) { const d = new Uint8Array(GRID.nx * GRID.nz * 4); for (let i = 0; i < H.length; i++) { d[i * 4] = Math.max(0, Math.min(255, (H[i] + 2) / 14 * 255)); d[i * 4 + 3] = 255; } const t = new T.DataTexture(d, GRID.nx, GRID.nz, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; }
export function makeLake(H) {
  const g = new T.PlaneGeometry(116, 104, 58, 52); g.rotateX(-Math.PI / 2); const hT = { value: heightTexture(H) };
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...U, uH: hT, uSplash: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, -99, 0)) } }, transparent: true, depthWrite: false, vertexShader: /* glsl */`uniform float uTime;varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);p.y+=sin(p.x*.35+uTime*.9)*.035+sin(p.z*.42-uTime*.7+p.x*.1)*.035;w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: GLSL + /* glsl */`varying vec3 w;uniform sampler2D uH,uRock;uniform vec4 uSplash[4],uPlanet;
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
void main(){vec2 huv=(w.xz-vec2(${GRID.x0.toFixed(1)},${GRID.z0.toFixed(1)})+.5)/vec2(${GRID.nx}.,${GRID.nz}.);float bed=texture2D(uH,huv).r*14.-2.,dp=w.y-bed;if(dp<-.12)discard;vec3 v=normalize(cameraPosition-w);
 vec2 c=w.xz-vec2(${LAKE.x}.,${LAKE.z}.);float r=length(c*vec2(1.,1.12));vec2 s=rot(c,r*.045-uTime*.018);
 float warp=texture2D(uRock,s/61.).b*.5+texture2D(uRock,s/37.+.3).a*.5;
 float f1=abs(sin(r*.34+warp*5.+atan(s.y,s.x)*2.-uTime*.22));float swirl=smoothstep(.10,.0,f1)*smoothstep(1.,5.,dp)*(.4+.6*warp);float sw2=smoothstep(.35,.0,f1)*.22*smoothstep(1.,5.,dp);
 vec2 cu=w.xz/5.2+vec2(warp*.35,uTime*.016);float ca=texture2D(uRock,cu).r*texture2D(uRock,w.xz/6.7-uTime*.013+.2).r;ca=max(ca,texture2D(uRock,w.xz/14.+uTime*.007).r*.32);
 vec3 n=normalize(vec3((texture2D(uRock,w.xz/17.+uTime*.012).b-.5)*.22,1.,(texture2D(uRock,w.xz/17.-uTime*.012+.4).a-.5)*.22));float fr=pow(1.-max(dot(n,v),0.),3.5);
 vec3 rd=reflect(-v,n);rd.y=abs(rd.y);vec3 sky=skyGrad(rd);float az=atan(rd.x,-rd.z);sky+=uAurora*mix(vec3(.05,1.,1.25),vec3(.95,.12,1.5),smoothstep(.2,.5,rd.y))*(.35+.65*sin(az*3.1+uTime*.2+sin(az*9.)*.6))*.75*smoothstep(.02,.2,rd.y);
 float pl=smoothstep(uPlanet.w*1.35,uPlanet.w*.6,length(rd-normalize(uPlanet.xyz)));sky+=vec3(.75,.35,1.6)*pl*.9;
 vec3 deep=mix(vec3(.018,.52,.60),vec3(.012,.135,.40),smoothstep(.5,8.,dp));vec3 col=deep*(.80+.20*uSunC.b*.5);
 col+=vec3(.10,.95,.92)*(swirl*.95+sw2)+vec3(.12,.80,.85)*ca*.55*smoothstep(.1,1.2,dp);
 col=mix(col,sky*1.15,clamp(fr*.85+.06,0.,1.));
 float glint=smoothstep(.985,.999,dot(normalize(rd+vec3(0,.02,0)),uSun));col+=vec3(1.2,1.4,1.6)*glint*.7;
 float shore=exp(-dp*2.6);float fo=smoothstep(.55,.2,abs(fract(dp*1.4-uTime*.22+warp)-.5))*exp(-dp*1.5);col+=vec3(.25,1.05,1.10)*(shore*.55+fo*.55);
 for(int i=0;i<4;i++){float a=uTime-uSplash[i].z;if(a<2.2){float d=distance(w.xz,uSplash[i].xy),R=a*2.6*uSplash[i].w;col+=vec3(.5,1.1,1.2)*smoothstep(.28,.0,abs(d-R))*(1.-a/2.2)*.9;}}
 vec3 ld=uLamp.xyz-w;col+=uLampC*uLamp.w*.10/(1.+dot(ld,ld)*.12);col+=col*waveGlow(w)*.6;
 float al=clamp(.38+dp*.16+fr*.6+shore*.25+swirl*.4,0.,.95)*smoothstep(-.12,.10,dp);gl_FragColor=vec4(fogged(col,w),al);
 ${OUT}
}` }));
  m.position.set(LAKE.x, 0, LAKE.z); m.renderOrder = 2; m.frustumCulled = false; let k = 0;
  return { mesh: m, splash(x, z, s = 1) { m.material.uniforms.uSplash.value[k++ % 4].set(x, z, U.uTime.value, s); } };
}
// Cascate: nastri verticali che si fermano al livello del lago
export function makeFalls(list) {
  const pos = [], uv = [], idx = [], par = [];
  for (const f of list) { // f = {p: profilo [[x,y,z]...], w: larghezza, yaw: direzione trasversale}
    const seg = 8, rows = f.p.length - 1, c = Math.cos(f.yaw || 0), s = Math.sin(f.yaw || 0), b = pos.length / 3; let len = 0;
    for (let j = 0; j <= rows; j++) { const q = f.p[j]; if (j) len += Math.hypot(q[0] - f.p[j - 1][0], q[1] - f.p[j - 1][1], q[2] - f.p[j - 1][2]); for (let i = 0; i <= seg; i++) { const u = i / seg, lx = (u - .5) * f.w * (1 + .16 * j / rows); pos.push(q[0] + lx * c, q[1] + Math.sin(u * Math.PI) * .22, q[2] - lx * s); uv.push(u * f.w, len); par.push(len, 1); } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = b + j * (seg + 1) + i; idx.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aP', new T.Float32BufferAttribute(par, 2)); g.setIndex(idx);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `attribute vec2 aP;varying vec2 u;varying vec3 w;varying vec2 q;void main(){u=uv;q=aP;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fragmentShader: GLSL + /* glsl */`varying vec2 u,q;varying vec3 w;uniform sampler2D uRock;void main(){float b=max(uWater,.4);if(w.y<b-.1)discard;float a=texture2D(uRock,vec2(u.x*.16,u.y*.022-uTime*.16)).b,c=texture2D(uRock,vec2(u.x*.30+.3,u.y*.035-uTime*.27)).a,l=texture2D(uRock,vec2(u.x*.11,u.y*.012-uTime*.21)).r;float s=smoothstep(.35,.9,a*.6+c*.6);vec3 col=mix(vec3(.03,.24,.62),vec3(.16,.95,1.15),s)+vec3(.8,1.,1.1)*l*.55;float f=exp(-(w.y-b)*.55);col+=vec3(.6,1.,1.1)*f*.9;float al=(.42+.45*s+.25*l+f*.4)*smoothstep(0.,.8,u.y);gl_FragColor=vec4(fogged(col,w),clamp(al,0.,.93));
 ${OUT}
}` })); m.renderOrder = 3; m.frustumCulled = false; return m;
}
// Pulviscolo e semi di luce che seguono la telecamera (avvolti in una scatola)
export function makeMotes(n = 420) {
  const R = rng(5), g = new T.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([R() * 46, R() * 18, R() * 46], i * 3); s[i] = R(); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aS', new T.BufferAttribute(s, 1));
  const m = new T.Points(g, new T.ShaderMaterial({ uniforms: { ...U, uC: { value: new T.Vector3() }, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: /* glsl */`attribute float aS;uniform float uTime,uPx,uAurora;uniform vec3 uC;varying float a;varying vec3 c;void main(){vec3 b=vec3(46.,18.,46.);vec3 q=position+vec3(sin(uTime*.21+aS*40.)*1.4,uTime*(.12+aS*.22),cos(uTime*.17+aS*30.)*1.4);vec3 w=mod(q-uC,b)-b*.5+uC;vec4 v=viewMatrix*vec4(w,1.);float d=-v.z;a=smoothstep(23.,14.,length(w-uC))*smoothstep(.6,2.5,d)*(.4+.6*sin(uTime*(1.+aS*2.)+aS*60.));c=mix(mix(vec3(.45,.75,1.6),vec3(1.2,.4,1.5),step(.5,aS)),vec3(1.7,1.15,.45),step(1.-.22*uAurora,aS));gl_Position=projectionMatrix*v;gl_PointSize=uPx*(5.+aS*7.)/max(d,1.)*2.2;}`, fragmentShader: `varying float a;varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float k=pow(max(1.-d,0.),1.8);gl_FragColor=vec4(c*k*max(a,0.),1.);\n${OUT}\n}` })); m.frustumCulled = false; m.renderOrder = 6; return m;
}
