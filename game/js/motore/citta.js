// La città attorno al Rift: i grattacieli di data/citta.txt riuniti in dodici spicchi (con uno sguardo se ne vedono tre o quattro) e le macchine volanti che ci girano in mezzo.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { COMUNE } from './glsl.js';
import { registra } from './materia.js';
import { UA } from './acqua.js';
const SPICCHI = 12, SFERA = new T.Sphere(), rgb = h => [h >> 16 & 255, h >> 8 & 255, h & 255];
// tavolozze: i due colori dei tubi e la luce delle finestre
const TAV = [[0xb06bff, 0x5fdcff, 0xffc987], [0x5fe4ff, 0xff6fd0, 0xa9c4ff], [0xff5fc8, 0xa070ff, 0xffb4e4], [0xffb04a, 0xb06bff, 0xffd59a], [0x4af0d0, 0xb06bff, 0x9fe8ff], [0xb06bff, 0xff6fd0, 0xd9ccff]].map(t => t.map(rgb));
// la curva del mondo qui si ferma presto: le torri restano in piedi oltre l'orizzonte
const VERT = `${COMUNE} uniform mat4 viewMatrix,projectionMatrix; uniform float uPix; in vec3 position,normal; in vec4 color,extra; in vec2 uv; out vec3 vW,vN,vD; out vec4 vC,vE; out vec2 vU;
#ifdef AUTO
in vec4 rotta; in vec3 colore;
#endif
void main(){ vec3 w=position,n=normal; vec4 c=color;
#ifdef AUTO
 float a=rotta.w+uT*rotta.z,r=rotta.x+4.*sin(a*3.+rotta.w*5.); vec3 f=vec3(cos(a),0.,sin(a))*sign(rotta.z),s=vec3(f.z,0.,-f.x); w=vec3(r*sin(a),rotta.y+1.6*sin(a*5.+rotta.w),-r*cos(a))+s*w.x+f*w.z+vec3(0.,w.y,0.); n=s*n.x+f*n.z+vec3(0.,n.y,0.); if(extra.x<2.5&&extra.z<1.)c.rgb*=colore;
#endif
 vW=w; vN=n; vC=c; vE=vec4(extra.x>4.5?3.:extra.x,extra.yzw/255.); vU=uv*(8./1024.); if(uSpec.x>.5){ w.y=uSpec.y-max(w.y-uSpec.y,0.); n.y=-n.y; }
 // tubi accesi: nastri girati verso chi guarda, mai più sottili di un pixel
 if(extra.x>4.5){ vec3 V=uCam-w; float l=length(V),r=max(uv.y/1024.,l*uPix*.6); vec3 S=cross(n,V/l); w+=S*(sign(uv.x)*r/max(length(S),.05)); }
 float d=clamp(dot(w.xz-uCur.xy,uCurD)-uCur.w,0.,45.); w.y-=d*d*uCur.z; vD=w-uCam; gl_Position=projectionMatrix*(viewMatrix*vec4(w,1.)); }`;
const FRAG = `${COMUNE} uniform vec3 uZen,uOriz,uBas; uniform float uOriE; in vec3 vW,vN,vD; in vec4 vC,vE; in vec2 vU; out vec4 o;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 vetro(float r){ return lin(r<.36?vec3(.60,.66,1.):r<.58?vec3(.46,.86,1.):r<.74?vec3(.92,.88,1.):r<.90?vec3(1.,.77,.48):vec3(1.,.55,.86)); }
vec3 volta(float e){ return mix(uBas,mix(uOriz,uZen,smoothstep(.10,.75,e)),smoothstep(-.02,.24,e)); }
void main(){ vec3 N=normalize(vN),V=normalize(uCam-vW); float el=asin(clamp(normalize(vD).y,-1.,1.))-uOriE; if(uSpec.x>.5)el=-el; float ti=floor(vE.x+.5),dist=length(vD.xz),al=0.,s=floor(vC.a*255.+.5)*1.37; vec3 lc=lin(vC.rgb);
 // foschia: la stessa del cielo a quella altezza, fitta ai piedi e più fitta per le torri lontane
 float e0=max(el,0.); vec3 neb=mix(volta(el*1.05),mix(uBas,uOriz,.30)*1.04,exp(-e0*26.)*.70); float fo=1.-(1.-.80*exp(-e0*5.2))*(1.-.66*smoothstep(62.,205.,dist)); fo*=.56+.44*uNotte;
 float nv=s01(dot(N,V)),so=.5+.5*dot(N,uSole); vec3 sc=mix(uZen*.80+uOriz*.20,uOriz*1.15+uBas*.30,vE.y)*mix(.34,1.,uNotte),c=sc*(.52+.62*so)+sc*uSoleC*.5*so; c+=(uOriz*.60+uBas*.22)*pow(1.-nv,3.)*(.35+.4*uNotte); c+=vec3(.50,.16,.46)*s01(dot(N,vec3(.28,.30,-.91)))*.15*(.4+.6*uNotte);
 float gi=.42+.58*uNotte; vec3 lu=vec3(0.);
 if(ti<.5){ // finestre: stanze accese a gruppi, le altre sono vetro scuro
  vec2 g=vU/vec2(2.5,3.6),k=floor(g),f=abs(fract(g)-.5),w=fwidth(g); float y4=floor(k.y/4.); vec2 z=vec2(floor((k.x+floor(h21(vec2(s,y4))*3.))/3.),y4); float rz=h21(z+s),on=step(1.-(rz>.64?.80:.09),h21(k+s+.5)); if(h21(k+s+5.)>.95)on=step(.5,fract(uT*.021+rz*9.));
  float a=smoothstep(.29+w.x,.29-w.x,f.x)*smoothstep(.30+w.y,.30-w.y,f.y),lo=smoothstep(.95,.40,max(w.x,w.y)); a=mix(.35,a,lo); on=mix(.30,on,lo); vec3 q=mix(vetro(h21(z*1.7+s+9.)),lc,.40); lu=q*on*a*(.55+.70*h21(k*1.7+s)); c=mix(c,c*.62+neb*.07,a*(1.-on));
 } else if(ti<1.5){ // strisce che salgono
  float g=vU.x/3.4,k=floor(g),f=abs(fract(g)-.5),w=fwidth(g),r=h21(vec2(k+s,1.3)),a=smoothstep(.075+w,.075-w*.5,f),z=h21(vec2(k+s,floor(vU.y/9.))); lu=lc*a*step(.40,r)*(.22+.80*smoothstep(.80,1.,sin(vU.y*.22-uT*.7+r*40.))+.38*step(.50,z));
 } else if(ti>3.5){ // piani accesi
  float g=vU.y/3.6,k=floor(g),f=abs(fract(g)-.5),w=fwidth(g),x=vU.x/(6.+8.*h21(vec2(k,s))),r=h21(vec2(floor(x)+s,k)),a=smoothstep(.17+w,.17-w*.5,f)*step(.05,fract(x)); a=mix(a,.34,smoothstep(.5,1.2,w)); lu=mix(vetro(h21(vec2(k,s+3.))),lc,.45)*a*step(.62,r)*(.35+.65*h21(vec2(floor(vU.x/2.5),k+s))); c*=1.-.20*a*step(r,.62);
 }
 float lampo=vE.w>.5?.35+.65*step(.55,fract(uT*.55+s)):1.; if(ti>2.5&&ti<3.5){ c=lc*1.25*lampo*(.55+.45*gi); al=.62*lampo*gi; c=mix(c,neb+c*.25,fo*.62); al*=1.-fo*.55; }
 else { c=mix(c,neb,fo); if(vE.z>.02){ c+=lc*vE.z*.95*(1.-fo*.7); al=vE.z*.30; } float q=(1.-fo*.60)*gi; c+=lu*q*1.05; al=max(al,s01(max(lu.r,max(lu.g,lu.b)))*q*.42); }
 o=vec4(gam(min(c,vec3(1.2))),max(al,step(.5,uSpec.x))); }`;
const materie = new Map(), materia = auto => { let m = materie.get(auto); if (!m) { m = registra(new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, ...UA }, defines: auto ? { AUTO: 1 } : {}, side: auto ? T.DoubleSide : T.FrontSide })); materie.set(auto, m); } return m; };
/** vertice di un nastro: uv = lato e mezzo spessore (in millimetri circa), presi da tono e trasparenza */
const nastro = (ex, col, W, e, q, k) => { if (ex[e * 4] < 5) return; W[q * 2] = ex[e * 4 + 1] > 127 ? 1024 : -1024; W[q * 2 + 1] = col[e * 4 + 3] / 255 * k * 1024; };
export class Citta {
  constructor(R, pk) {
    const C = pk.dati('corona'), k = C.dim[1], N = C.info.torri, per = Array.from({ length: SPICCHI }, () => []); this.spicchi = []; this.tri = 0;
    for (let i = 0; i < C.dim[0]; i++) { const o = C.subarray(i * k, i * k + k); per[Math.floor(((Math.atan2(o[1], -o[2]) / (2 * Math.PI) + 1) % 1) * SPICCHI) % SPICCHI].push(o); }
    for (const L of per) if (L.length) this.spicchi.push(this._mesh(R, this._unisci(pk, N, L), materia(false)));
    const g = pk.geo('vettura'), A = g.attributes, n = 24, uv = A.uv.array.slice(), [ox, oy, oz] = g.userData.o, d = g.userData.info.q, P = new Float32Array(A.position.count * 3), ro = new Float32Array(n * 4), co = new Uint8Array(n * 3); for (let i = 0; i < A.position.count; i++) { P[i * 3] = A.position.array[i * 4] * d + ox; P[i * 3 + 1] = A.position.array[i * 4 + 1] * d + oy; P[i * 3 + 2] = A.position.array[i * 4 + 2] * d + oz; }
    for (let i = 0; i < n; i++) { const f = (i * .618) % 1, r = 82 + 34 * ((i * .37) % 1); ro.set([r, 27 + 26 * f, (i % 2 ? 1 : -1) * (9 + 7 * ((i * .73) % 1)) / r, i / n * Math.PI * 2 + f], i * 4); co.set([[70, 52, 120], [230, 220, 250], [255, 176, 74], [40, 30, 66]][i % 4], i * 3); }
    const G = new T.InstancedBufferGeometry(), at = (q, a, s, z) => G.setAttribute(q, new T.BufferAttribute(a, s, z)); at('position', P, 3); G.setAttribute('normal', A.normal); const c = A.color.array.slice(); for (let i = 0; i < uv.length / 2; i++) { nastro(A.extra.array, c, uv, i, i, 1); c[i * 4 + 3] = 128; } at('color', c, 4, true); G.setAttribute('extra', A.extra); at('uv', uv, 2); G.setAttribute('rotta', new T.InstancedBufferAttribute(ro, 4)); G.setAttribute('colore', new T.InstancedBufferAttribute(co, 3, true)); G.setIndex(g.index); G.instanceCount = n; const m = this.auto = new T.Mesh(G, materia(true)); m.frustumCulled = false; m.matrixAutoUpdate = false; R.scena.add(m);
  }
  _mesh(R, g, mat) { const f = () => { const m = new T.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; return m; }, m = f(), s = f(); s.userData.di = m; m.userData.spe = s; R.scena.add(m); R.rifl.add(s); this.tri += g.index.count / 3; return m; }
  _unisci(pk, N, L) {
    let nv = 0, ni = 0; const Q = L.map(o => { const g = pk.geo(N[o[0]]); nv += g.attributes.position.count; ni += g.index.count; return g; }), P = new Float32Array(nv * 3), M = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), E = new Uint8Array(nv * 4), W = new Int16Array(nv * 2), I = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni), B = new T.Box3(); let v = 0, i = 0; const p = new T.Vector3();
    L.forEach((o, j) => {
      const g = Q[j], A = g.attributes, n = A.position.count, [ox, oy, oz] = g.userData.o, d = g.userData.info.q, a = o[3] * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), k = o[4], h = o[5], tv = TAV[o[6] | 0], sl = g.userData.slot, x = A.position.array, m = A.normal.array, uv = A.uv.array, col = A.color.array, ex = A.extra.array;
      for (let e = 0; e < n; e++) {
        const q = v + e, X = (x[e * 4] * d + ox) * k, Y = x[e * 4 + 1] * d + oy, Z = (x[e * 4 + 2] * d + oz) * k; P[q * 3] = c * X + s * Z + o[1]; P[q * 3 + 1] = Y * (Y > 0 ? h : 1); P[q * 3 + 2] = c * Z - s * X + o[2]; if (Y > 0) B.expandByPoint(p.fromArray(P, q * 3)); let mx = m[e * 4], my = m[e * 4 + 1], mz = m[e * 4 + 2]; const na = ex[e * 4] > 4; if (na) { my *= h / k; const l = 127 / (Math.hypot(mx, my, mz) || 1); mx *= l; my *= l; mz *= l; } M[q * 4] = c * mx + s * mz; M[q * 4 + 1] = my; M[q * 4 + 2] = c * mz - s * mx;
        const t = sl ? sl[e] : 0, u = t ? tv[t - 1] : null; for (let z = 0; z < 3; z++) C[q * 4 + z] = u ? col[e * 4 + z] * u[z] / 255 : col[e * 4 + z]; C[q * 4 + 3] = o[7] * 255; if (na) nastro(ex, col, W, e, q, k); else { W[q * 2] = uv[e * 2] * k / 2; W[q * 2 + 1] = uv[e * 2 + 1] * h / 2; }
      }
      E.set(A.extra.array, v * 4); const t = g.index.array; for (let e = 0; e < t.length; e++) I[i + e] = t[e] + v; v += n; i += t.length;
    });
    const g = new T.BufferGeometry(), at = (n, a, s, z) => g.setAttribute(n, new T.BufferAttribute(a, s, z)); at('position', P, 3); at('normal', M, 4, true); at('color', C, 4, true); at('extra', E, 4); at('uv', W, 2); g.setIndex(new T.BufferAttribute(I, 1)); const S = B.getBoundingSphere(new T.Sphere()); g.boundingSphere = S; return g;
  }
  /** quali spicchi si vedono (il cono è già pronto); rif = allo specchio ci vanno solo se la qualità lo permette */
  scegli(FR, cur, dir, rif) {
    for (const m of this.spicchi) { const S = m.geometry.boundingSphere, d = Math.min(45, Math.max(0, (S.center.x - cur.x) * dir.x + (S.center.z - cur.y) * dir.y - cur.w)); SFERA.center.copy(S.center); SFERA.center.y -= d * d * cur.z; SFERA.radius = S.radius; m.visible = FR.intersectsSphere(SFERA); m.userData.noRif = !rif; }
  }
}
