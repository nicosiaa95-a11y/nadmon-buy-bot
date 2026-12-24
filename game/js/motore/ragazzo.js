// Il ragazzo dai capelli turchesi (personaggio disegnato dall'utente): stesse ossa e stessi gesti dei gatti, ma viso umano e capelli a ciocche.
// Viso ricalcato dal disegno: un occhio arancione e uno azzurro con la pupilla a serratura, ciglia spesse, sorriso appena accennato.
import * as T from '../../vendor/three.js';
import { COMUNE, VERT, LUCE } from './glsl.js';
import { Gatto, NOSSA, OSSI } from './gatto.js';
const VS = `${COMUNE}${VERT}
in vec4 color; in vec4 extra; in vec2 uv; out vec3 vW; out vec3 vN; out vec4 vC; out vec4 vE; out vec2 vU; out vec3 vP; out vec3 vR;
void main(){ mat3 R; vec3 w=mondo(position,R,0.); vW=w; vN=R*normal; vC=color; vE=extra; vU=uv*(1./1024.); vP=position*uQ.w+uQ.xyz; vR=abs(extra.x-13.)<.5?R*(extra.yzw/127.5-1.):normal; gl_Position=schermo(w);}`;
const FS = `${COMUNE}${LUCE}
uniform sampler2DArray uMat; in vec3 vW; in vec3 vN; in vec4 vC; in vec4 vE; in vec2 vU; in vec3 vP; in vec3 vR; out vec4 o;
uniform vec4 uVis,uSgu,uCig,uOgg;
float sEl(vec2 p,vec2 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-3);}
float bor(float d,float w){return smoothstep(w,-w,d);}
float gau(float x){return exp(-x*x);} float smn(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
// bordo basso e bordo alto delle ciglia (s: dal naso verso l'esterno, in metri)
float cB(float s){float a=s01(-s/.062); return s<0.?-.0170*pow(a,2.2):-.0030*s01(s/.062)+.0136*pow(s01((s-.064)/.016),1.5);}
float cT(float s){float a=max(-s/.062,0.); return s<0.?.0157-.0330*pow(a,2.6):.0157+s*(.10-2.*s);}
void viso(inout vec3 g,inout float occ,inout float vero,float f){
 vec2 q=vP.xy; float px=max(fwidth(q.x),fwidth(q.y))*.75+.00025,dx=q.x>0.?1.:-1.; vec2 e=vec2(abs(q.x)-.1204,q.y-.995); float bl=max(q.x>0.?uVis.x:uVis.y,0.),feli=uSgu.w;
 // guance, naso, ombra sotto la fronte
 vec2 gu=(vec2(abs(q.x),q.y)-vec2(.152,.893))/vec2(.056,.036); g=mix(g,vec3(.955,.55,.42),exp(-dot(gu,gu))*.54*f);
 vec2 na=(q-vec2(0.,.9130))/vec2(.021,.015); g=mix(g,vec3(.96,.60,.48),exp(-dot(na,na))*.36*f); g=mix(g,vec3(1.,.97,.93),bor(length((q-vec2(.004,.9195))/vec2(1.15,1.))-.0030,.0022)*.65*f);
 // palpebra: piega morbida e velo rosato sopra le ciglia
 float pie=e.y-(.0297-5.5*(e.x-.006)*(e.x-.006))+.010*bl; g=mix(g,vec3(.86,.55,.44),gau(pie/(pie>0.?.0062:.0024))*.62*smoothstep(-.064,-.030,e.x)*smoothstep(.060,.020,e.x)*f); g=mix(g,vec3(.95,.62,.50),gau((e.y-.018)/.013)*.42*smoothstep(-.03,.05,e.x)*smoothstep(.095,.06,e.x)*f);
 // occhio
 vec2 k=vec2(e.x-.12*(e.y+.018),e.y+.018); float de=sEl(k,vec2(.0600,.0590)),su=cB(e.x); float giu=-.018-.059*sqrt(max(1.-k.x*k.x/.0036,0.))+.012; float lid=mix(su,giu,bl); lid+=e.x*uCig.y*.35*(1.-bl)-.006*max(uVis.w-.4,0.)*(1.-bl); float d=max(de,e.y-lid),ap=(1.-step(.95,bl))*(1.-step(.5,feli));
 float bw=mix(0.,.0100,smoothstep(-.030,.058,e.x)); float fa=max(max(de-bw,-de),e.y-lid); g=mix(g,mix(vec3(.44,.27,.23),vec3(.60,.27,.21),smoothstep(-.05,-.01,e.y)),bor(fa,px)*smoothstep(-.034,.0,e.x)*.92*ap*f);
 vec3 bi=mix(vec3(.985,.968,.945),vec3(.80,.755,.745),smoothstep(-.030,.0,e.y-lid+.004)); bi=mix(bi,vec3(.86,.80,.78),smoothstep(-.010,.0,de)); 
 vec2 i=vec2(e.x+.0108-uSgu.x*dx,e.y+.0240-uSgu.y); float ir=sEl(i,vec2(.0376,.0514)); bool az=q.x>0.; vec3 A=az?vec3(.170,.455,.700):vec3(.705,.355,.030),Bc=az?vec3(.255,.610,.860):vec3(.905,.525,.065),Cc=az?vec3(.425,.765,.970):vec3(.965,.655,.165),Dc=az?vec3(.600,.880,1.):vec3(1.,.775,.300),Ec=az?vec3(.110,.330,.560):vec3(.520,.250,.020);
 float v=i.y/.0514; vec3 ic=mix(Bc,A,smoothstep(-.10,.75,v)); ic=mix(ic,Cc,smoothstep(-.10,-.85,v)); ic=mix(ic,Dc,bor(sEl(i-vec2(.0010,-.0480),vec2(.0185,.0235)),.0022+px)*.72); ic=mix(ic,Ec,smoothstep(-.0075,-.0005,ir)*.85); ic=mix(ic,Ec*.75,smoothstep(-.020,.002,e.y-lid)*.55);
 vec2 h=i-vec2(-.0014,.0032); float s=mix(1.,uSgu.z,.6); h/=s; float ser=smn(length(h)-.0110,length(max(abs(h+vec2(0.,.0140))-vec2(.0034,.0138),0.))-.0018,.0055); ic=mix(ic,vec3(.035,.028,.034),bor(ser*s,px));
 if(az){ vec2 l=e-vec2(.0070,-.0085); l=vec2(l.x+l.y*.25,l.y-l.x*.10); ic=mix(ic,vec3(1.),bor(sEl(l,vec2(.0098,.0033)),px+.0004)); }
 vec3 oc=mix(bi,ic,bor(ir,px)); float K=bor(d,px)*ap; g=mix(g,oc,K*f); occ=K*f; vero=K*bor(ir,px)*f;
 // ciglia di sopra (scendono con la palpebra), ciuffetto, codine di sotto
 float to=cT(e.x)-su,l0=max(lid-e.y,e.y-lid-to*mix(1.,.62,bl)); l0=max(l0,max(-.0655-e.x,e.x-.0800)); float ciu=max(abs(e.x-.0325-(e.y-lid-.016)*-.20)-.0050*s01(1.-(e.y-lid-.012)/.0165),max(lid+.010-e.y,e.y-lid-.0290)); l0=min(l0,ciu);
 float ti=min(max(abs((e.y+.0640)+(e.x-.0530)*.42)-.0013,abs(e.x-.0530)-.0062),max(abs((e.x-.0355)-(-(e.y+.0790))*.70)-.0014,abs(e.y+.0790)-.0050)); float li=bor(l0,px)*(1.-step(.5,feli)); g=mix(g,vec3(.36,.22,.19),bor(ti,px)*.9*ap*f);
 vec3 nc=mix(vec3(.150,.100,.092),vec3(.215,.145,.130),s01((e.y-lid)/.018)); g=mix(g,nc,li*f); occ*=1.-li;
 float al=abs(e.y-(-.012-e.x*e.x*13.))-.0052*(1.-.45*smoothstep(.02,.055,abs(e.x))); al=max(al,abs(e.x)-.0560); g=mix(g,nc,bor(al,px)*step(.5,feli)*f);
 // sopracciglia
 float bs=e.x,bh=e.y-uCig.z-(-bs*uCig.y*.55)*uCig.x*-1.; float bc=.0648-3.*(bs-.012)*(bs-.012),bt=.0075*(1.-.85*smoothstep(.030,.066,bs)); float br=max(abs(bh-bc)-bt,max(-.0560-bs+(bh-bc)*.35,bs-.066)); vec3 sc=vec3(.128,.118,.128)*(1.+.14*sin((bh-bc)*2600.+bs*300.)*smoothstep(.0012,.0004,px)); g=mix(g,sc,bor(br,px)*f);
 // bocca
 float ape=uVis.z,sor=uVis.w; float w=.0394+.004*max(sor-.3,0.); vec2 m=vec2(q.x,q.y-.8684); float t=abs(m.x)/w,ts=sqrt(t*t+.012); float cu=-.0035*(1.-ts)-.0046*sin(3.14159*min(ts,1.)); cu*=1.+.8*max(sor-.3,0.); cu=mix(cu,.0065*(1.-t*t)-.004,s01(-sor*1.2)); float gr=mix(.00115,.0024,smoothstep(.70,1.,t));
 g=mix(g,vec3(.93,.60,.49),gau((m.y-cu+.0085)/.0052)*gau(m.x/.022)*.55*(1.-s01(ape*3.))*f);
 float bo=max(abs(m.y-cu)-gr,abs(m.x)-w); bo=min(bo,length(vec2(abs(m.x)-w,m.y-cu*0.+.0))-.0020); vec3 bcv=mix(vec3(.60,.33,.25),vec3(.235,.105,.085),smoothstep(.35,.95,t));
 if(ape>.02){ vec2 b=vec2(m.x,m.y+.006+.012*ape); float ww=.020+.012*max(sor,0.)+.004*ape; float c=sEl(b,vec2(ww,.004+.020*ape)); c=max(c,b.y-.006-.010*ape+b.x*b.x*5.); vec3 dn=mix(vec3(.42,.11,.13),vec3(.95,.45,.44),bor(sEl(b+vec2(0.,.014*ape+.003),vec2(ww*.70,.011*ape+.002)),.0025)); g=mix(g,dn,bor(c,px)*f); bo=mix(bo,min(max(bo,ww*.0-c),abs(c)-.0014),s01(ape*4.)); }
 g=mix(g,bcv,bor(bo,px)*.95*f); }
void main(){ vec3 N=normalize(vN),V=normalize(uCam-vW); float st=floor(vE.x+.5),luce=vE.z/255.,luc=vE.w/255.,ao=vC.a; vec3 a=abs(vR); a*=a;a*=a; a/=a.x+a.y+a.z+1e-4; float k=st==15.?3.2:st==8.?3.4:2.; vec3 g=vC.rgb; float occ=0.,vero=0.,mor=.34,vel=.40; vec4 t=vec4(.5);
 bool cap=st==13.,pel=st==14.; vec3 spe=vec3(0.);
 if(cap){ // capelli: fili sottili lungo la ciocca e un riflesso che la attraversa
  luce=luc=0.; vec3 Tn=normalize(vR); float fw=max(fwidth(vU.x),1e-5); float x=vU.x+sin(vU.y*2.1+vU.x*3.)*.012;
  float f1=sin(x*95.+sin(x*23.)*2.2),f2=sin(x*211.+sin(x*61.)*1.7+vU.y*1.2),f3=sin(x*37.+sin(x*9.)*3.); float fi=f3*.50*smoothstep(.10,.03,fw)+f1*.32*smoothstep(.040,.012,fw)+f2*.22*smoothstep(.018,.006,fw); g*=1.+fi*.085; mor=.58; vel=.62; ao=mix(ao,1.,.12);
  vec3 Ts=normalize(Tn+N*(fi*.10)); vec3 H=normalize(uSole+V); float th=dot(Ts,H),sh=sqrt(max(1.-th*th,0.)); float nl=s01(dot(N,uSole)*1.4+.15); spe=(uSoleC*(pow(sh,26.)*.085+pow(sh,90.)*.05)*nl+uCie*pow(sqrt(max(1.-pow(dot(Ts,normalize(V+vec3(0.,.9,0.))),2.),0.)),22.)*.050)*ao; }
 else if(pel){ mor=.95; vel=.30; g*=mix(vec3(1.),vec3(1.03,.93,.86),(1.-ao)*.8); ao=mix(ao,1.,.45); if(vE.y>8.)viso(g,occ,vero,smoothstep(.02,.35,vE.y/255.)); }
 else { t=texture(uMat,vec3(vP.xy*k,st))*a.z+texture(uMat,vec3(vP.zy*k+.31,st))*a.x+texture(uMat,vec3(vP.xz*k+.57,st))*a.y; g*=mix(vec3(1.),t.rgb*2.,st==8.?.20:st==10.?.35:.8); if(st==8.||st==15.){mor=.42;vel=.70;} else if(st==10.)vel=.15; luc*=.4+.6*smoothstep(.15,.85,t.a); }
 g=mix(g,uOgg.rgb,uOgg.a); vec3 alb=lin(clamp(g,0.,1.)); luc=max(luc,occ*.62); vec3 c=illumina(alb,N,V,vW,ao,mor,vel*(1.-occ),luc,0.)+spe;
 if(pel){ float nv=s01(dot(N,V)); c+=alb*vec3(1.,.42,.26)*pow(1.-nv,2.6)*.14*(uCie+uSoleC*.3)*ao; c+=alb*vec3(1.,.66,.50)*(.10*uSoleC+.22*uCie)*s01(.62-N.y*.75)*ao; } // sangue sotto la pelle, sui bordi
 if(st==10.){ vec3 rf=reflect(-V,N); c=mix(c,alb*mix(uTer*1.1,uCie*2.1+uSoleC*.35*pow(s01(dot(rf,uSole)),6.),smoothstep(-.25,.65,rf.y)),.55); }
 float acc=luce*(.42+.58*uNotte); acc=max(acc,vero*.30*uNotte); c=mix(c,alb*(1.30+.45*uNotte),s01(acc)); c=nebbia(c,vW); o=vec4(gam(tono(c)),s01(luce*(.42+.58*uNotte)+vero*.18*uNotte)*.9); }`;
export class SartaRagazzo { constructor(pk) { this.pk = pk; const o = pk.dati('ossa'); this.riposo = Array.from({ length: NOSSA }, (_, i) => [o[i * 3], o[i * 3 + 1], o[i * 3 + 2]]); this.padre = o.info.padre; this.g = []; const a = this.riposo[7], b = this.riposo[8], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); this.asse = [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d]; } geo(L, l) { return this.g[l] ??= (() => { const g = this.pk.geo('testa', l); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e6); g.userData.tri = g.index.count / 3; return g; })(); } lascia() { } }
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ap = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), O = OSSI;
// Gesti: quali mani si aprono (d destra, s sinistra), ritocchi alla posa dei gatti (le sue braccia partono più in basso) e quanto si gira il polso
const GESTI = {
  saluta: { d: 1, agg: [['brD', 0, -.62, -.34], ['avD', 0, 0, .20]] }, gioia: { d: 1, s: 1, agg: [['brS', 0, .25, .10], ['brD', 0, -.25, -.10]] },
  applaude: { d: 1, s: 1, giro: 1.35 }, mostra: { d: 1, s: 1 }, spavento: { d: 1, s: 1 } };
/** rotazione di un angolo attorno a un asse, scritta come la vogliono le ossa (Y·X·Z) */
function attorno(P, b, x, y, z, a) { const c = Math.cos(a), s = Math.sin(a), t = 1 - c, i = b * 9; P[i] = Math.asin(cl(-(t * y * z - s * x), -1, 1)); P[i + 1] = Math.atan2(t * x * z + s * y, t * z * z + c); P[i + 2] = Math.atan2(t * x * y + s * z, t * y * y + c); }
export class Ragazzo extends Gatto {
  constructor(R, sarta, op = {}) { super(R, sarta, null, { ...op, vs: VS, fs: FS }); }
  vesti() { this.look = null; this.G = [0, 1, 2].map(l => this.sarta.geo(null, l)); const l = this.l; this.l = -1; this.lod(Math.max(0, l)); }
  passo(dt, st = {}) { this._dt = Math.min(dt, .1); this._st = st; super.passo(dt, st); }
  /** la posa è quella dei gatti: qui le ossa della coda diventano mani, pugni e ciuffo */
  scrivi() {
    const P = this.posa, dt = this._dt || 0, st = this._st || {}, G = this.emo ? GESTI[this.emo] : null, k = G ? cl(this.emoT * 5) * cl((this.emoD - this.emoT) * 5) : 0, M = this.mani ??= { d: 0, s: 0, giro: 0, x: 0, z: 0, vx: 0, vz: 0, agg: new Float32Array(P.length) };
    M.d = ap(M.d, G?.d && k > .35 ? 1 : 0, 20, dt); M.s = ap(M.s, G?.s && k > .35 ? 1 : 0, 20, dt); M.giro = ap(M.giro, G?.giro || 0, 14, dt); const [dx, dy, dz] = this.sarta.asse;
    for (const [aperta, pugno, q, v] of [[O.co1, O.co3, M.d, -1], [O.co2, O.co4, M.s, 1]]) { P.fill(0, aperta * 9, aperta * 9 + 6); P.fill(0, pugno * 9, pugno * 9 + 6); if (M.giro > .01) attorno(P, aperta, v * dx, dy, dz, M.giro * v); const a = q < .02 ? 0 : q, b = q > .98 ? 0 : 1 - q; for (let j = 6; j < 9; j++) { P[aperta * 9 + j] = a; P[pugno * 9 + j] = b; } }
    // ciuffo: molla che resta indietro quando corre, salta o si gira
    const tx = -.10 * cl(this.vel / 5) - .03 * cl(st.vy || 0, -4, 4) * (st.aria ? 1 : 0) + .9 * this.molla.s + .025 * Math.sin(this.t * 1.7), tz = -.05 * this.giro + .02 * Math.sin(this.t * 1.1 + 1); M.vx += ((tx - M.x) * 170 - M.vx * 9) * dt; M.vz += ((tz - M.z) * 170 - M.vz * 9) * dt; M.x = cl(M.x + M.vx * dt, -.5, .5); M.z = cl(M.z + M.vz * dt, -.5, .5); const c = O.co5 * 9; P.fill(0, c, c + 6); P.fill(1, c + 6, c + 9); P[c] = M.x; P[c + 2] = M.z;
    if (!G?.agg || k <= 0) return super.scrivi(); for (const [b, x, y, z] of G.agg) { const i = O[b] * 9; P[i] += x * k; P[i + 1] += y * k; P[i + 2] += z * k; } super.scrivi(); for (const [b, x, y, z] of G.agg) { const i = O[b] * 9; P[i] -= x * k; P[i + 1] -= y * k; P[i + 2] -= z * k; }
  }
}
