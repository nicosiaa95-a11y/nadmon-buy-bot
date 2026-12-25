// Vetri e ologrammi: le parti trasparenti del mondo al neon. I vetri seguono gli edifici (istanze); gli ologrammi di tutto il Rift sono poche mesh sole, a zone.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { COMUNE, VERT } from './glsl.js';
import { registra } from './materia.js';
import { UA } from './acqua.js';

const V_VETRO = `${COMUNE}${VERT} in vec4 color,extra; out vec3 vW,vN; out vec4 vC; out float vV,vL; void main(){ mat3 R; vec3 w=mondo(position,R,0.); vW=w; vN=R*normal; vC=color; vL=extra.z/255.; vV=1.;
#ifdef IST
 vV=aTinta.a; vC.rgb*=aTinta.rgb;
#endif
 gl_Position=schermo(w); }`;
// vetro: una velatura colorata, il cielo riflesso di taglio, due luci larghe da studio e il lampo del sole. Di notte ci si specchiano le insegne
const F_VETRO = `${COMUNE} uniform vec3 uZen,uOriz,uBas; uniform highp sampler2D uRumo; in vec3 vW,vN; in vec4 vC; in float vV,vL; out vec4 o;
void main(){ vec3 N=normalize(vN),V=normalize(uCam-vW); if(dot(N,V)<0.)N=-N; float nv=s01(dot(N,V)),f=1.-nv; f=.045+.955*f*f*f*f; vec3 R=reflect(-V,N); float e=R.y; vec3 cie=mix(uBas,mix(uOriz,uZen,smoothstep(.10,.75,e)),smoothstep(-.02,.24,e)); cie=mix(cie,uTer*.5+uNebC*.25,smoothstep(.02,-.25,e));
 float az=atan(R.x,-R.z),st=texture(uRumo,vec2(az*1.15,.23)).b,s2=texture(uRumo,vec2(az*2.9,.61)).b; vec3 ins=mix(vec3(.55,.25,1.),mix(vec3(1.,.45,.75),vec3(.25,.85,1.),smoothstep(.4,.6,s2)),smoothstep(.45,.6,st)); cie+=ins*smoothstep(.52,.74,st)*smoothstep(.34,.04,abs(e-.07))*uNotte*.8;
 float q=dot(N,normalize(vec3(.62,.0,.78)))*1.3+N.y*.55,b=smoothstep(.52,.60,q)*smoothstep(.80,.73,q)+smoothstep(.86,.89,q)*smoothstep(.96,.93,q)*.7; b*=smoothstep(-.15,.25,N.y)*smoothstep(.98,.75,N.y);
 vec3 H=normalize(uSole+V); float nh=s01(dot(N,H)),sp=pow(nh,520.)*2.4+pow(nh,60.)*.16; vec3 lu=uCie*.55+uOri*.25+uSoleC*.18; float al=1.-(1.-vC.a)*(1.-f*.9); al=max(al,b*.13);
 vec3 c=lin(vC.rgb)*(lu+vL*1.4)*vC.a+cie*f*1.05+uSoleC*sp+(uCie*.55+uOriz*.25+.05)*b*.26; float d=distance(vW.xz,uCam.xz),k=smoothstep(uNeb.x,uNeb.y,d)*uNeb.z; c=mix(c,uNebC*al,k); c=c/max(al,.02); c=min(c,vec3(4.)); c=1.-exp(-c*1.15); al=min(al+sp*.2,1.)*vV; o=vec4(gam(c)*al,al); }`;

const V_OLO = `${COMUNE} uniform mat4 viewMatrix,projectionMatrix; uniform float uPix; in vec3 position,normal; in vec4 perno; in vec4 color,extra; in vec2 uv; in float fase; out vec3 vW,vN; out vec4 vC; out vec2 vU,vL; out float vT,vF;
mat2 giro(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void main(){ vec3 p=position,n=normal; float s=extra.y/255.,a=s<.5?sin(uT*.85+fase*6.)*s*1.5:uT*(s-.5)*2.6+fase*6.; mat2 G=giro(a); p.xz=G*p.xz; n.xz=G*n.xz; if(extra.w<.5)p.y+=sin(uT*1.25+fase*9.)*.035; vec3 w=perno.xyz+p;
 float ri=floor(w.y*26.),t=floor(uT*9.+fase*20.),h=fract(sin(ri*12.9898+t*78.233)*43758.5453); if(h>.988&&extra.w<.5)w.xz+=vec2(.05,.03)*(h-.994)*160.; vN=n; vC=color; vT=extra.x; vU=uv*(1./1024.); vF=fase; vL=vec2(0.);
 // fili e puntini: si allargano di traverso allo sguardo e non scendono mai sotto il pixel (da lontano si affievoliscono invece di sfarfallare)
 if(extra.x<.5||extra.x>3.5){ vec3 V=uCam-w; float di=length(V),mi=di*uPix*.62; V/=di; if(extra.x<.5){ float r=vU.y*perno.w/16.,k=max(r,mi); vec3 S=cross(n,V); S/=max(length(S),.05); vL.x=extra.z>0.?1.:-1.; w+=S*vL.x*k; vC.a*=r/k; } else { float r=normal.x*perno.w/8.,k=max(r,mi); vec3 X=normalize(vec3(V.z,0.,-V.x)),Y=cross(V,X); vL=vU*4.-1.; w+=(X*vL.x+Y*vL.y)*k; vC.a*=r/k; } }
 vW=w; float d=max(dot(w.xz-uCur.xy,uCurD)-uCur.w,0.); w.y-=d*d*uCur.z; gl_Position=projectionMatrix*(viewMatrix*vec4(w,1.)); }`;
// ologramma: 0 = linee luminose dal cuore chiaro, 1 = superfici che si vedono di taglio, 2 = fascio del proiettore, 3 = velo pieno (schermi, dischi)
const F_OLO = `${COMUNE} in vec3 vW,vN; in vec4 vC; in vec2 vU,vL; in float vT,vF; out vec4 o;
void main(){ float ty=floor(vT+.5),a=vC.a; bool fi=ty<.5||ty>3.5; vec3 c=lin(vC.rgb); float y=vW.y*46.-uT*2.2,fw=fwidth(vW.y*46.),ri=mix(.62+.38*smoothstep(.12,.42,abs(fract(y)-.5)),.82,s01(fw*1.6-.2)); float on=.92+.08*sin(uT*29.+vF*9.)*sin(uT*7.1+vF*5.),nv; if(fi){ float q=dot(vL,vL); if(q>1.&&ty>3.5)discard; nv=sqrt(max(1.-q,0.)); } else nv=abs(dot(normalize(vN),normalize(uCam-vW)));
 if(fi){ c=mix(c,vec3(1.),nv*nv*.28)*1.1; ri=.55+.45*ri; } else if(ty<1.5){ float r=1.-nv; a*=.30+1.1*r*r; } else if(ty<2.5){ float v=1.-s01(vU.y); a*=v*v*(.55+.45*sin(vU.x*50.+uT*.7)); } 
 float ba=fract(vW.y*.42-uT*.16+vF); a*=1.+.55*smoothstep(.90,.97,ba)*smoothstep(1.,.97,ba); a*=ri*on*mix(.62,1.,uNotte); float d=distance(vW.xz,uCam.xz); a*=1.-.85*smoothstep(uNeb.x,uNeb.y,d)*uNeb.z; a*=smoothstep(.5,1.6,1./gl_FragCoord.w); a=s01(a); o=vec4(min(gam(c*1.15),vec3(1.))*a,a*.62); if(fi)o=vec4(o.rgb*(2.-o.rgb),o.a*2.); }`; // il nastro vale le due facce del tubo
let mv = null, mo = null;
export function materiaVetro() {
  if (mv) return mv; mv = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: V_VETRO, fragmentShader: F_VETRO, uniforms: { ...U, ...UA }, defines: { IST: 1 }, transparent: true, depthWrite: false, side: T.DoubleSide }); mv.blending = T.CustomBlending; mv.blendSrc = T.OneFactor; mv.blendDst = T.OneMinusSrcAlphaFactor; mv.blendSrcAlpha = T.ZeroFactor; mv.blendDstAlpha = T.OneFactor; return registra(mv);
}
// 203 = OneMinusSrcColorFactor (nel three.js ridotto non è esportato): la luce si somma senza mai bruciare
export function materiaOlo() {
  if (mo) return mo; mo = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: V_OLO, fragmentShader: F_OLO, uniforms: { ...U }, transparent: true, depthWrite: false, side: T.DoubleSide }); mo.blending = T.CustomBlending; mo.blendSrc = T.OneFactor; mo.blendDst = 203; mo.blendSrcAlpha = T.OneFactor; mo.blendDstAlpha = T.OneFactor; return registra(mo);
}
const ZONA = 24;
/** L = [{ n: modello, p: [x, y, z], r: giro in gradi, k: scala, f: fase }] → una mesh per zona, da mettere fra le trasparenze */
export function creaOlogrammi(pk, L) {
  const per = new Map(); for (const o of L) { if (!pk.ha(o.n)) continue; const k = Math.floor(o.p[0] / ZONA) + '|' + Math.floor(o.p[2] / ZONA); if (!per.has(k)) per.set(k, []); per.get(k).push(o); } const out = [];
  for (const Z of per.values()) {
    let nv = 0, ni = 0; for (const o of Z) { const g = pk.geo(o.n); nv += g.attributes.position.count; ni += g.index.count; }
    const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), K = new Float32Array(nv * 4), C = new Uint8Array(nv * 4), E = new Uint8Array(nv * 4), W = new Int16Array(nv * 2), F = new Float32Array(nv), I = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni); let v = 0, i = 0; const lo = new T.Vector3(1e9, 1e9, 1e9), hi = new T.Vector3(-1e9, -1e9, -1e9);
    for (const o of Z) {
      const g = pk.geo(o.n), A = g.attributes, n = A.position.count, d = g.userData.info, [ox, oy, oz] = d.o, a = (o.r || 0) * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), k = o.k || 1, p = A.position.array, m = A.normal.array;
      for (let j = 0; j < n; j++) { const x = (p[j * 4] * d.q + ox) * k, y = (p[j * 4 + 1] * d.q + oy) * k, z = (p[j * 4 + 2] * d.q + oz) * k, q = v + j; P[q * 3] = c * x + s * z; P[q * 3 + 1] = y; P[q * 3 + 2] = c * z - s * x; const mx = m[j * 4], mz = m[j * 4 + 2]; N[q * 4] = c * mx + s * mz; N[q * 4 + 1] = m[j * 4 + 1]; N[q * 4 + 2] = c * mz - s * mx; K[q * 4] = o.p[0]; K[q * 4 + 1] = o.p[1]; K[q * 4 + 2] = o.p[2]; K[q * 4 + 3] = k; F[q] = o.f ?? 0; }
      C.set(A.color.array, v * 4); E.set(A.extra.array, v * 4); W.set(A.uv.array, v * 2); const t = g.index.array; for (let j = 0; j < t.length; j++) I[i + j] = t[j] + v; v += n; i += t.length; const r = d.r * k + 1; lo.min(new T.Vector3(o.p[0] - r, o.p[1] - r, o.p[2] - r)); hi.max(new T.Vector3(o.p[0] + r, o.p[1] + r, o.p[2] + r));
    }
    const g = new T.BufferGeometry(), at = (n, a, s, z) => g.setAttribute(n, new T.BufferAttribute(a, s, z)); at('position', P, 3); at('normal', N, 4, true); at('perno', K, 4); at('color', C, 4, true); at('extra', E, 4); at('uv', W, 2); at('fase', F, 1); g.setIndex(new T.BufferAttribute(I, 1)); const c = lo.clone().add(hi).multiplyScalar(.5); g.boundingSphere = new T.Sphere(c, lo.distanceTo(c)); const m = new T.Mesh(g, materiaOlo()); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 24; out.push(m);
  } return out;
}
