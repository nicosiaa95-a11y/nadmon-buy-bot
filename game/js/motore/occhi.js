// La sfera dei cento occhi: ossidiana lucida sospesa sulla fontana. Gli occhi seguono chi passa, sbattono le palpebre e, quando si annoiano, guardano in giro.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { COMUNE, VERT, LUCE } from './glsl.js';
import { registra, materia, OPZ } from './materia.js';
import { UA } from './acqua.js';

const V_OCCHI = `${COMUNE}${VERT}
uniform vec4 uMira; in vec4 aC,aT; in vec2 aU; out vec3 vW,vN,vL; out vec2 vU,vP; out vec3 vK; // uMira: dove guardare, quanta attenzione · aC: direzione dell'occhio e seme · aT: verso orizzontale e raggio (0 = guscio)
float h1(float x){return fract(sin(x*127.1+3.1)*43758.5453);}
void main(){ mat3 R; vec3 w=mondo(position,R,0.); vW=w; vN=R*normal; vL=normal; vU=aU; vK=vec3(0.,aC.w,1.); vP=vec2(0.);
 if(aT.w>0.){ float s=aC.w,t=uT; vec3 C=R*aC.xyz,X=R*aT.xyz,Y=cross(C,X),d=normalize(uMira.xyz-modelMatrix[3].xyz-C*.9); vK.x=aT.w;
  float v=.34+.5*h1(s),k=floor(t*v+s*17.),f=smoothstep(0.,.09,fract(t*v+s*17.)); vec2 a=vec2(h1(k+s*31.),h1(k*1.7+s*53.))-.5,b=vec2(h1(k-1.+s*31.),h1(k*1.7-1.7+s*53.))-.5,sac=mix(b,a,f);
  vec2 g=vec2(dot(d,X),dot(d,Y)); float fr=dot(d,C); if(fr<.25)g*=(.97/max(length(g),.05))*smoothstep(-1.,.1,fr); float at=uMira.w*(.35+.65*smoothstep(-.7,.25,fr)); vP=g*vec2(.50,.34)*at+sac*vec2(.52,.26)*(1.12-at);
  float p=2.6+4.6*h1(s*7.3),q=fract(t/p+h1(s*3.7))*p,bl=smoothstep(0.,.07,q)*smoothstep(.22,.10,q); vK.z=(1.-bl)*(aT.w>.4?1.:.72+.28*h1(s*11.)); }
 gl_Position=schermo(w); }`;
const F_OCCHI = `${COMUNE}${LUCE} uniform highp sampler2D uRumo; uniform vec3 uZen,uOriz,uBas; uniform vec4 uBuco; in vec3 vW,vN,vL; in vec2 vU,vP; in vec3 vK; out vec4 o;
void main(){ if(gl_FragCoord.z<uBuco.w){ vec2 q=(gl_FragCoord.xy-uBuco.xy)/max(uBuco.z,1.); vec2 p=mod(gl_FragCoord.xy,4.); float r=fract((p.x*5.+p.y*11.+floor(p.x*.5)*3.)/16.); if(uBuco.z>1.&&r<1.05*(1.-smoothstep(.55,1.,dot(q,q))))discard; }
 vec3 N=normalize(vN),V=normalize(uCam-vW),alb=vec3(.020,.012,.042),lume=vec3(0.); float gl=1.,ag=0.; vec2 st=vL.xy;
 // guscio: polvere di stelle dentro l'ossidiana
 { vec4 a=texture(uRumo,vL.xy*.9+vL.z*.31),b=texture(uRumo,vL.zy*2.3+.4); alb=mix(alb,vec3(.10,.045,.24),smoothstep(.45,.75,a.b)); lume+=vec3(.55,.35,1.)*pow(s01(b.b*1.25-.18),14.)*1.5; }
 if(vK.x>0.){ float x=vU.x,y=vU.y,s=max(1.-x*x,0.),ap=vK.z,se=vK.y,e=fwidth(y)+.004,gr=step(.4,vK.x);
  float su=mix(-.30*s,.86*pow(s,.72)+vP.y*.42*s,ap),gi=mix(-.33*s,-.62*pow(s,.90)+vP.y*.22*s,ap),de=smoothstep(su+e,su-e,y)*smoothstep(gi-e,gi+e,y)*step(.0001,s);
  vec2 q=vec2(x,y*.74)-vP; float r=length(q),RI=mix(.43,.39,gr),k=r/RI,px=fwidth(r)+.002; float an=atan(q.y,q.x),fb=.5+.5*sin(an*21.+2.2*sin(an*5.+se*40.)),h=fract(se*61.7);
  vec3 i0=vec3(.055,.008,.40),i1=vec3(.52,.22,1.); if(h>.86){i0=vec3(.36,.05,.01);i1=vec3(1.,.50,.12);} else if(h>.74){i0=vec3(.01,.08,.36);i1=vec3(.16,.72,1.);} if(gr>.5){i0=vec3(.06,.006,.42);i1=vec3(.56,.24,1.);}
  vec3 sc=mix(vec3(.80,.76,1.),vec3(.22,.13,.50),smoothstep(.42,1.02,length(vec2(x,y*.92)))); vec3 ir=mix(i1,i0,smoothstep(.30,.96,k)); ir+=i1*.75*pow(fb,3.)*smoothstep(.30,.55,k)*smoothstep(.98,.70,k); ir*=.30+.70*smoothstep(1.02,.88,k);
  vec2 z=q/RI; float pu=min(length(z-vec2(0.,.16))-.25,max(abs(z.x)-(.085+.17*s01((.10-z.y)/.60)),abs(z.y+.21)-.33)),ez=px/RI; float bu=smoothstep(ez,-ez,pu); // pupilla a buco di serratura
  ir=mix(ir,vec3(.004,.001,.012),bu); vec3 oc=mix(sc,ir,smoothstep(RI+px,RI-px,r)); float om=mix(.28,1.,smoothstep(-.01,.32,su-y))*mix(.60,1.,smoothstep(0.,.16,y-gi)); oc*=om;
  float lu=smoothstep(.115+px,.075,length(vec2(x,y*.74)-vP-vec2(-.13,.15)))+.55*smoothstep(.055+px,.030,length(vec2(x,y*.74)-vP-vec2(.12,-.10))); oc=mix(oc,vec3(1.,.97,1.),s01(lu)*step(.02,su-y));
  vec3 al=i1*smoothstep(1.0,.45,k)*(1.-bu)*(.55+.45*fb)*om*(.55+.65*uNotte);
  // palpebre: pelle d'ossidiana con la piega, e un filo d'oro lungo l'orlo
  float bo=smoothstep(1.03,.86,length(vec2(x,y))); vec3 pa=mix(vec3(.050,.024,.125),vec3(.170,.085,.36),smoothstep(-.7,.8,y))*(.55+.45*smoothstep(.02,.22,abs(y-su-.24*s))); alb=mix(alb,pa,bo);
  float w=mix(.040,.026,gr),orl=min(abs(y-su),abs(y-gi)*1.15),or1=smoothstep(w+e,w-e*.5,orl)*smoothstep(.0,.16,s)*bo; lume*=1.-bo; alb=mix(alb,oc,de*bo); lume=mix(lume,al,de*bo); alb=mix(alb,vec3(.86,.52,.15),or1); lume+=vec3(.55,.28,.06)*or1*(.25+.55*uNotte); gl=mix(1.,.85,de*bo); ag=max(or1*.35,de*bo*smoothstep(1.,.6,k)*(1.-bu)*.62); }
 float ao=.62+.38*s01(N.y*.6+.7); vec3 c=illumina(alb,N,V,vW,ao,.30,.25,.70*gl,0.);
 // lucido: cielo e insegne che scorrono sulla superficie, bordo viola
 float nv=s01(dot(N,V)),f=.035+.72*pow(1.-nv,4.); vec3 R=reflect(-V,N); vec3 cie=mix(uBas,mix(uOriz,uZen,smoothstep(.10,.75,R.y)),smoothstep(-.02,.24,R.y)); cie=mix(cie,uTer*.4+vec3(.10,.04,.24)*uNotte,smoothstep(.02,-.25,R.y)); float az=atan(R.x,-R.z),a1=texture(uRumo,vec2(az*1.15,.23)).b,a2=texture(uRumo,vec2(az*2.9,.61)).b; vec3 ins=mix(vec3(.55,.25,1.),mix(vec3(1.,.45,.30),vec3(.25,.85,1.),smoothstep(.4,.6,a2)),smoothstep(.45,.6,a1)); cie+=ins*smoothstep(.50,.72,a1)*smoothstep(.36,.05,abs(R.y+.02))*(.25+.9*uNotte);
 c+=cie*f*gl; vec3 H=normalize(normalize(vec3(-.45,.75,.50))+V); c+=vec3(.95,.90,1.)*pow(s01(dot(N,H)),180.)*.9*gl; c+=mix(vec3(.42,.16,1.),vec3(.10,.55,1.),s01(-N.y*.5+.5))*pow(1.-nv,3.)*(.20+.55*uNotte); c+=lume;
 c=nebbia(c,vW); o=vec4(gam(tono(c)),max(s01(ag)*.9,step(.5,uSpec.x))); }`;
/** guscio e cupolette degli occhi; k < 1 = versione leggera, per il riflesso e da lontano */
function forma(D, r0, k) {
    const P = [], N = [], K = [], C = [], X = [], I = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), d = new T.Vector3(), su = new T.Vector3(0, 1, 0);
    const S = new T.SphereGeometry(r0 * .985, k < 1 ? 24 : 40, k < 1 ? 16 : 26), sp = S.attributes.position, sn = S.attributes.normal; for (let i = 0; i < sp.count; i++) { P.push(sp.getX(i), sp.getY(i), sp.getZ(i)); N.push(sn.getX(i), sn.getY(i), sn.getZ(i)); K.push(0, 0); C.push(0, 0, 1, 0); X.push(1, 0, 0, 0); } for (const i of S.index.array) I.push(i);
    for (let i = 0; i < D.dim[0]; i++) { // ogni occhio è una cupoletta ovale posata sul guscio
      a.set(D[i * 5], D[i * 5 + 1], D[i * 5 + 2]); const ra = D[i * 5 + 3], gi = D[i * 5 + 4]; b.crossVectors(su, a); if (b.lengthSq() < .01) b.set(1, 0, 0).addScaledVector(a, -a.x); b.normalize().applyAxisAngle(a, gi); c.crossVectors(a, b); const seme = (i * .6180339 + .11) % 1, tn = Math.tan(ra), gr = i < 7, F = k < 1 ? gr ? [0, .55, .86, 1] : [0, .72, 1] : gr ? [0, .34, .62, .84, 1] : [0, .55, .86, 1], ns = Math.round((i ? gr ? 18 : i < 22 ? 14 : 10 : 26) * (k < 1 ? .62 : 1)), alto = r0 * ra * .34, q0 = P.length / 3, pos = (u, w, o) => { const h = Math.max(0, 1 - u * u - w * w); return o.copy(a).addScaledVector(b, u * tn).addScaledVector(c, w * tn * .74).normalize().multiplyScalar(r0 * .985 + .004 + alto * Math.pow(h, .62)); };
      const pt = (u, w) => { pos(u, w, d); P.push(d.x, d.y, d.z); const e = .03, A = new T.Vector3(), B = new T.Vector3(), l = Math.min(1, .985 / Math.max(Math.hypot(u, w), 1e-6)), uu = u * l, ww = w * l; pos(uu + e, ww, A).sub(pos(uu - e, ww, B)); const G = A.clone(); pos(uu, ww + e, A).sub(pos(uu, ww - e, B)); G.cross(A).normalize(); if (G.dot(a) < 0) G.negate(); G.lerp(d.clone().normalize(), .25).normalize(); N.push(G.x, G.y, G.z); K.push(u, w); C.push(a.x, a.y, a.z, seme); X.push(b.x, b.y, b.z, ra); };
      pt(0, 0); for (let j = 1; j < F.length; j++) for (let v = 0; v < ns; v++) { const g = v / ns * Math.PI * 2; pt(F[j] * Math.cos(g), F[j] * Math.sin(g)); } for (let v = 0; v < ns; v++) { const n = (v + 1) % ns; I.push(q0, q0 + 1 + v, q0 + 1 + n); for (let j = 1; j < F.length - 1; j++) { const A = q0 + 1 + (j - 1) * ns, B = A + ns; I.push(A + v, B + v, B + n, A + v, B + n, A + n); } }
    }
    const G = new T.BufferGeometry(), at = (n, L, s) => G.setAttribute(n, new T.BufferAttribute(new Float32Array(L), s)); at('position', P, 3); at('normal', N, 3); at('aU', K, 2); at('aC', C, 4); at('aT', X, 4); G.setIndex(I); G.boundingSphere = new T.Sphere(new T.Vector3(), r0 * 1.4); return G;
}
/** pk = pacco con i posti degli occhi («occhi») e gli anelli; p = base della fontana */
export class Sfera {
  constructor(R, pk, p) {
    const D = pk.dati('occhi'), inf = D.info, r0 = this.r = inf.r; this.R = R; this.c = new T.Vector3(p[0], p[1] + inf.y, p[2]); this.y0 = this.c.y; this.t = 0; this.q = new T.Quaternion(); this.v = new T.Vector3(); this.m = new T.Vector3(0, 0, 9).add(this.c);
    const G = forma(D, r0, 1), GL = this.gl = [G, forma(D, r0, .5)]; this.tri = G.index.count / 3;
    const M = this.mat = registra(new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: V_OCCHI, fragmentShader: F_OCCHI, uniforms: { ...U, ...UA, uMira: { value: new T.Vector4(0, 0, 0, 1) } }, defines: { OMBRE: OPZ.OMBRE } })); M.userData.v = {}; const o = this.o = new T.Mesh(G, M); o.matrixAutoUpdate = false; R.metti(o); o.userData.gem.geometry = new T.SphereGeometry(r0 * 1.02, 14, 10); o.userData.spe.geometry = GL[1]; this.pezzi = [o];
    this.anelli = ['armilla1', 'armilla2'].filter(n => pk.ha(n)).map((n, i) => { const g = pk.geo(n), l = pk.geo(n, 1), a = new T.Mesh(g, materia({})); a.matrixAutoUpdate = false; a.userData.Q = g.userData.Q; a.userData.i = i; a.userData.gl = [g, l]; R.metti(a); a.userData.gem.geometry = a.userData.spe.geometry = l; this.pezzi.push(a); return a; }); this.att = 0; this.passo(0, new T.Vector3(this.c.x, this.c.y - 2, this.c.z + 6), 1e9);
  }
  /** quanto è vicina: da lontano bastano meno triangoli */
  livello(l) { if (l === this.l) return; this.l = l; this.o.geometry = this.gl[l]; for (const a of this.anelli) a.geometry = a.userData.gl[l]; }
  mostra(si) { for (const o of this.pezzi) o.visible = si; }
  /** la testa di chi gioca è coperta dalla sfera? */
  copre(da, a) { const x = a.x - da.x, y = a.y - da.y, z = a.z - da.z, l = x * x + y * y + z * z || 1, t = ((this.c.x - da.x) * x + (this.c.y - da.y) * y + (this.c.z - da.z) * z) / l; return t > .02 && t < .97 && Math.hypot(da.x + x * t - this.c.x, da.y + y * t - this.c.y, da.z + z * t - this.c.z) < this.r * 1.55; }
  /** occhio = dove guardare (chi gioca, oppure l'obiettivo): la sfera si gira piano verso di lui e gli occhi lo seguono */
  passo(dt, occhio, sub = 0) {
    this.t += dt; const { c, m, v } = this, d = Math.hypot(occhio.x - c.x, occhio.z - c.z), k = 1 - Math.exp(-dt * 5) || (sub ? 1 : 0), kg = 1 - Math.exp(-dt * 1.15) || (sub ? 1 : 0); this.att += ((d < 24 ? 1 : .35) - this.att) * (sub ? 1 : 1 - Math.exp(-dt * 1.5)); m.lerp(occhio, k); this.mat.uniforms.uMira.value.set(m.x, m.y, m.z, this.att);
    c.y = this.y0 + Math.sin(this.t * .7) * .07; v.set(m.x - c.x, Math.max(-2.6, Math.min(2.6, (m.y - c.y) * .75)), m.z - c.z).normalize(); const q = QT.setFromRotationMatrix(MT.lookAt(v, ZERO, SU)); this.q.slerp(q, kg); const o = this.o; o.matrix.compose(c, this.q, UNO); o.matrixWorld.copy(o.matrix);
    for (const a of this.anelli) { const i = a.userData.i, s = i ? -1 : 1; EU.set((i ? .95 : .38) + Math.sin(this.t * .23 + i * 2) * .10, this.t * (.32 - .10 * i) * s + i, (i ? .30 : -.22), 'YXZ'); MT.compose(c, QT.setFromEuler(EU), UNO); a.matrixWorld.multiplyMatrices(MT, a.userData.Q); a.matrix.copy(a.matrixWorld); }
  }
}
const QT = new T.Quaternion(), MT = new T.Matrix4(), ZERO = new T.Vector3(), SU = new T.Vector3(0, 1, 0), UNO = new T.Vector3(1, 1, 1), EU = new T.Euler();
