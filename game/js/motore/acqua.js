// Acqua: lago (livello che segue l'andamento del Rift), fiume, cascate; e il cielo con pianeta, nuvole, stelle, aurora.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { COMUNE, LUCE } from './glsl.js';
import { registra, OPZ, UA0, UST } from './materia.js';
import { Cielo } from './ora.js';
export const UA = { uRumo: UA0.uRumo, uLetto: { value: null }, uRifl: UST.uRifl, uPx: UST.uPx, uHaRif: { value: 0 }, uZen: { value: Cielo.z }, uOriz: { value: Cielo.r }, uBas: { value: Cielo.b }, uAur: { value: .35 }, uPian: { value: 1 }, uOriE: { value: -.4 }, uInv: { value: new T.Matrix4() } };
const V0 = `${COMUNE} uniform mat4 modelMatrix,viewMatrix,projectionMatrix; in vec3 position; in vec4 color; in vec2 uv; out vec3 vW; out vec4 vC; out vec2 vU;
void main(){ vec3 w=(modelMatrix*vec4(position,1.)).xyz; vW=w; vC=color; vU=uv/1024.; float d=max(dot(w.xz-uCur.xy,uCurD)-uCur.w,0.); w.y-=d*d*uCur.z; gl_Position=projectionMatrix*(viewMatrix*vec4(w,1.)); }`;
const CIELO = `uniform vec3 uZen,uOriz,uBas; uniform float uAur,uPian,uOriE; uniform highp sampler2D uRumo;
vec3 volta(float e){ return mix(uBas,mix(uOriz,uZen,smoothstep(.10,.75,e)),smoothstep(-.02,.24,e)); }`;
const F_ACQUA = `${COMUNE}${LUCE}${CIELO}
uniform sampler2D uRifl; uniform highp sampler2D uLetto; uniform vec2 uPx; uniform float uHaRif; in vec3 vW; in vec4 vC; in vec2 vU; out vec4 o;
void main(){ vec3 V=normalize(uCam-vW); float t=uT;
#ifdef LAGO
 vec2 p=vW.xz; vec4 a=texture(uRumo,p*.11+vec2(t*.012,t*.017)),b=texture(uRumo,p*.27+vec2(-t*.021,t*.013)),c=texture(uRumo,p*.047-vec2(t*.006,0.)); float lon=exp(-distance(p,uCam.xz)*.018); vec2 g=((a.rg-.5)*.40+(b.rg-.5)*.34+(c.rg-.5)*.26)*(.25+.75*lon); vec2 q=(p+70.)/140.; float in1=step(max(abs(q.x-.5),abs(q.y-.5)),.4985); float fondo=mix(-2.6,texture(uLetto,q).r,in1); float dp=vW.y-fondo; float corr=0.;
#else
 vec2 p=vec2(vU.x,vU.y-t*1.1); vec4 a=texture(uRumo,p*vec2(.22,.10)),b=texture(uRumo,p*vec2(.45,.22)+.37); vec2 g=(a.rg-.5)*1.1+(b.rg-.5)*.8; vec2 q=(vW.xz+70.)/140.; float dp=vW.y-texture(uLetto,q).r; float corr=vC.r; float orlo=smoothstep(.0,.05,dp)*smoothstep(-.015,.05,vW.y-uLago.x); if(orlo<.01)discard; dp=max(dp,.06); float alto_=smoothstep(.0,.16,vW.y-uLago.x);
#endif
 float giorno=1.-uNotte; vec3 N=normalize(vec3(-g.x*.55,1.,-g.y*.55)); float k=s01(dp/2.6); vec3 lume=uSoleC*.75*(.35+.65*ombra(vW,vec3(0.,1.,0.),1.))+uCie*.95;
 vec3 basso=lin(vec3(.40,.66,.95)),medio=lin(vec3(.32,.36,.88)),fondoC=lin(vec3(.17,.15,.62)); vec3 col=mix(mix(basso,medio,smoothstep(0.,.36,k)),fondoC,smoothstep(.30,1.,k)); col=mix(col,col*vec3(.72,.62,.98),uNotte*.5); vec3 cc=col*lume; float alfa=mix(.42,.93,smoothstep(.0,.55,k));
 float nv=s01(dot(N,V)),f=.10+.90*pow(1.-nv,4.); vec3 R=reflect(-V,N); vec3 cie=volta(s01(R.y*.9)+.05);
 vec3 rif=cie; if(uHaRif>.01){vec4 z=texture(uRifl,gl_FragCoord.xy*uPx+N.xz*vec2(.030,.045)+vec2(0.,.002)); vec3 zz=lin(z.rgb); rif=mix(cie,zz,z.a*uHaRif);} cc=mix(cc,rif,s01(f*.80+.13)); alfa=max(alfa,s01(f*.9+.1));
 // schiuma: riva che respira, seconda riga più lontana, corrente
 float n=a.b*.6+b.b*.4;
#ifdef LAGO
 float on=dp+.05*sin(t*.9+n*7.)+(.5-n)*.16; float riga=smoothstep(.075,.035,on)*step(-.05,dp); float e2=fract(t*.10+n*.25); float seconda=smoothstep(.030,.0,abs(on-.10-e2*.30))*(1.-e2)*.65; float sch=max(riga,seconda)*in1;
#else
 float sch=smoothstep(.62-corr*.30,.82-corr*.22,b.b*.6+a.b*.5)*(.16+.80*corr); sch=max(sch,smoothstep(.60,.78,texture(uRumo,p*vec2(.40,.045)).b)*(.20+.3*corr)); sch=max(sch,smoothstep(.16,.05,dp+(b.b-.5)*.10)*.8); sch*=.4+.6*alto_;
#endif
 vec3 bianco=(uSoleC*.55+uCie*.62)*1.15; cc=mix(cc,bianco,sch*.55); cc+=mix(vec3(.10,.62,1.),vec3(.62,.22,1.),.5+.5*sin(vW.x*.13+vW.z*.17+t*.25))*sch*(.30+.75*uNotte); alfa=max(alfa,sch*.95);
 // scintille: piccoli lampi sulle creste rivolte alla luce
 vec3 Hh=normalize(uSole+V); vec2 g2=(texture(uRumo,vW.xz*.33+t*.031).rg-.5)*1.7+(texture(uRumo,vW.xz*.29-t*.027).rg-.5)*1.7; float sc=pow(s01(dot(normalize(vec3(-g2.x*.5,1.,-g2.y*.5)),Hh)),520.); float lampo=smoothstep(.55,.95,sc)*.8; cc+=uSoleC*lampo*(.9+uNotte*1.4);
 cc+=col*(lampioni(vW+vec3(0.,.6,0.),vec3(0.,1.,0.))+punti(vW,vec3(0.,1.,0.)))*.9;
 cc=nebbia(cc,vW);
#ifndef LAGO
 alfa*=orlo;
#endif
 o=vec4(gam(tono(cc))*alfa,alfa); }`;
const F_CASC = `${COMUNE}${LUCE} uniform highp sampler2D uRumo; in vec3 vW; in vec4 vC; in vec2 vU; out vec4 o;
void main(){ float t=uT,s=vU.y,x=vU.x; float v=1.+vC.r*1.6; vec2 p=vec2(x*.23,s*.075-t*.42); float a=texture(uRumo,p).b,b=texture(uRumo,p*vec2(2.3,1.4)+vec2(.3,-t*.16)).b,c=texture(uRumo,vec2(x*.6+.2,s*.02-t*.35)).b; float r=a*.45+b*.30+c*.25; float bordo=vC.g; float filo=smoothstep(.48,.62,r);
 vec3 lume=uSoleC*(.45+.35*ombra(vW,vec3(0.,.3,.95),.6))+uCie*.9; vec3 base=mix(lin(vec3(.36,.40,.95)),lin(vec3(.62,.80,1.)),r); vec3 cc=mix(base,vec3(.98),filo*.75+smoothstep(.72,1.,vC.b)*.6)*lume; cc=mix(cc,cc*vec3(.75,.78,1.15),uNotte*.5); float al=smoothstep(.0,.16,bordo+(r-.5)*.30)*mix(.80,.97,filo); cc=nebbia(cc,vW); o=vec4(gam(tono(cc))*al,al*(1.)); }`;
// zampilli: nastri che si voltano verso chi guarda, l'acqua accelera cadendo e verso la fine si rompe in gocce; dove cade, cerchi che si allargano
const V_ZAMP = `${COMUNE} uniform mat4 modelMatrix,viewMatrix,projectionMatrix; in vec3 position,normal,aux; in vec2 uv; out vec3 vW; out vec2 vU; out vec2 vK;
void main(){ vec3 w=(modelMatrix*vec4(position,1.)).xyz; if(aux.x<.5){ w.xz+=vec2(sin(uT*5.3+aux.y*9.-uv.y*9.),cos(uT*4.1+aux.y*7.-uv.y*8.))*.014*uv.y*uv.y; w+=normalize(cross(normal,uCam-w))*uv.x*aux.z; } vW=w; vU=uv; vK=aux.xy; float d=max(dot(w.xz-uCur.xy,uCurD)-uCur.w,0.); w.y-=d*d*uCur.z; gl_Position=projectionMatrix*(viewMatrix*vec4(w,1.)); }`;
const F_ZAMP = `${COMUNE}${LUCE} uniform highp sampler2D uRumo; in vec3 vW; in vec2 vU; in vec2 vK; out vec4 o;
void main(){ float t=uT,al,k; vec3 S=vec3(0.,1.,0.),lume=uSoleC*(.30+.55*ombra(vW,S,1.))+uCie*.95+(lampioni(vW,S)+punti(vW,S))*1.1;
 if(vK.x<.5){ float v=vU.y,u=abs(vU.x); float a=texture(uRumo,vec2(vK.y*.37+vU.x*.030,v*.34-t*.62)).b,b=texture(uRumo,vec2(vK.y*.71+vU.x*.075,v*.95-t*1.75)).b,q=(a*.55+b*.45-.5)*2.; float rotto=smoothstep(.42,1.,v); al=smoothstep(.0,.42,(1.-u)*(1.+.25*rotto)+q*mix(.35,1.5,rotto)-.34*rotto)*mix(.80,.92,rotto)*smoothstep(0.,.05,v); k=s01(.30+q*.8+smoothstep(.55,.05,abs(vU.x+.30))*.45+rotto*.35); }
 else if(vK.x>1.5){ vec2 p=vW.xz; float r=length(vU),m=abs(texture(uRumo,p*.37+vec2(t*.026,t*.017)).b-texture(uRumo,p*.33-vec2(t*.021,-t*.024)+.5).b); al=smoothstep(.060,.006,m)*.50*smoothstep(1.,.92,r)+smoothstep(.90,.985,r)*smoothstep(1.,.985,r)*.35; k=.80; } // il pelo dell'acqua: riflessi che si intrecciano
 else { float r=length(vU); if(r>1.)discard; float n=texture(uRumo,vU*.09+vec2(vK.y,t*.23)).b,f=fract(t*.85+vK.y),g=fract(t*.85+vK.y+.5); float an=smoothstep(.085,.0,abs(r-f))*(1.-f)+smoothstep(.085,.0,abs(r-g))*(1.-g); float sch=smoothstep(.36,.10,r+(n-.5)*.55); al=max(an*.55,sch*.85); k=.55+sch*.45; }
 vec3 c=mix(lin(vec3(.52,.86,.95)),vec3(.97),k)*lume; c=nebbia(c,vW); if(al<.004)discard; o=vec4(gam(tono(c))*al,al); }`;
/** gli zampilli della fontana: n archi dalla vaschetta alta alla vasca, disegnati insieme */
export function creaZampilli(o, n = 8, r0 = .70, y0 = 1.415, r1 = 1.33, y1 = .352) {
  const P = [], N = [], K = [], A = [], I = [], S = 18, L = r1 - r0, b = (Math.sqrt(.80 * L * L + 4 * L * L * (y0 - y1)) + Math.sqrt(.80) * L) / (2 * L * L), B = b * b, a = Math.sqrt(.80) * b; // parabola: sale di 20 cm e arriva nella vasca
  for (let i = 0; i < n; i++) {
    const g = (i + .5) / n * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), f = (i * .618) % 1; for (let j = 0; j <= S; j++) { const v = j / S, x = v * L, y = y0 + a * x - B * x * x, d = a - 2 * B * x, m = Math.hypot(1, d); for (const u of [-1, 1]) { P.push((r0 + x) * c, y, (r0 + x) * s); N.push(c / m, d / m, s / m); K.push(u, v); A.push(0, f, .024 + .030 * v); } if (j < S) { const q = i * (S + 1) * 2 + j * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  }
  for (let i = 0; i < n; i++) { const g = (i + .5) / n * Math.PI * 2, x = r1 * Math.cos(g), z = r1 * Math.sin(g), q = P.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + u * .23, y1, z + v * .23); N.push(0, 1, 0); K.push(u, v); A.push(1, (i * .618) % 1, 0); } I.push(q, q + 2, q + 1, q, q + 3, q + 2); }
  for (const [r, y, m] of [[1.60, .346, 28], [.73, 1.391, 18]]) { const q = P.length / 3; P.push(0, y, 0); N.push(0, 1, 0); K.push(0, 0); A.push(2, 0, 0); for (let i = 0; i <= m; i++) { const g = i / m * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); P.push(r * c, y, r * s); N.push(0, 1, 0); K.push(c, s); A.push(2, 0, 0); if (i < m) I.push(q, q + i + 2, q + i + 1); } }
  const G = new T.BufferGeometry(), at = (k, L, d) => G.setAttribute(k, new T.BufferAttribute(new Float32Array(L), d)); at('position', P, 3); at('normal', N, 3); at('uv', K, 2); at('aux', A, 3); G.setIndex(I); G.boundingSphere = new T.Sphere(new T.Vector3(0, .6, 0), 5); const m = new T.Mesh(G, matAcqua('zampillo')); m.position.set(...o.p); m.updateMatrix(); m.updateMatrixWorld(true); m.matrixAutoUpdate = false; return m;
}
export function matAcqua(tipo) {
  const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: tipo === 'zampillo' ? V_ZAMP : V0, fragmentShader: tipo === 'zampillo' ? F_ZAMP : tipo === 'cascata' ? F_CASC : F_ACQUA, uniforms: { ...U, ...UA }, defines: { OMBRE: OPZ.OMBRE, ...(tipo === 'lago' ? { LAGO: 1 } : {}) }, transparent: true, depthWrite: false, side: T.DoubleSide }); m.blending = T.CustomBlending; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor; return registra(m);
}
const V_CIELO = `precision highp float; uniform mat4 uInv; out vec3 vD; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; vec4 a=uInv*vec4(p,1.,1.); vD=a.xyz/a.w; gl_Position=vec4(p,.99999,1.); }`;
const F_CIELO = `${COMUNE}${CIELO} in vec3 vD; out vec4 o;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// una fila di torri lontane, a giro completo: n quante sono, hm quanto salgono, se il seme, fo quanta foschia hanno davanti
void torri(inout vec3 c,inout float al,float A,float el,float n,float hm,float se,float fo,float px){
 float x=A*n,k=mod(floor(x),n),f=fract(x)-.5,r=h21(vec2(k+.5,se)),r2=h21(vec2(k+.5,se+3.7)),r3=h21(vec2(k+.5,se+8.1)); float gr=.62+.62*sin(k/n*31.4159+se*2.)*sin(k/n*12.566+se); float h=hm*(.20+.80*r*r)*max(gr,.35),w=.22+.25*r2,e=px*n*.16,X=abs(f);
 float q=smoothstep(w+e,w-e,X)*smoothstep(h+px,h-px,el),h2=h*(1.08+.24*r3),w2=w*(.45+.30*r3); q=max(q,smoothstep(w2+e,w2-e,X)*smoothstep(h2+px,h2-px,el));
 if(r3>.50){ float h3=h2+h*(.25+.30*r2),t=s01((h3-el)/(h3-h2)),w3=w*.13*t; q=max(q,smoothstep(w3+e,w3-e,X)*smoothstep(h3+px,h3-px,el)); }
 if(q<=.002)return; vec3 neb=mix(uBas,uOriz,.55),sc=mix(uZen*1.05+uOriz*.10,neb,fo); sc*=1.+.16*sign(f)*(1.-fo);
 float nw=floor(6.+r2*7.),wx=(f/w*.5+.5)*nw,ch=hm*.030,wy=el/ch; vec2 id=vec2(floor(wx),floor(wy)),g=abs(fract(vec2(wx,wy))-.5); float ra=h21(id+k*3.1+se),lit=step(.52+.26*r,ra); float det=smoothstep(1.1,.35,px/ch*1.6); float fi=mix(.16,lit*step(g.x,.30)*step(g.y,.27),det)*step(X,w*.93)*step(el,h-ch*.7);
 float rt=h21(vec2(k,se+5.)); vec3 lc=rt<.55?vec3(.42,.58,1.):rt<.82?vec3(1.,.45,.86):vec3(1.,.66,.34); lc=mix(lc,vec3(.85,.88,1.),step(.93,ra)*.6); float fz=(1.-fo*.62)*(.40+.60*uNotte); c=mix(c,sc,q); c+=lc*fi*q*fz*.95; al=mix(al,0.,q); al=max(al,fi*q*fz*.50);
 if(rt>.40){ float co=smoothstep(px*1.6,0.,abs(el-h))*step(X,w)+smoothstep(e*1.6,0.,abs(X-w))*step(el,h)*step(.80,rt); vec3 nc=r2<.5?vec3(1.,.22,.85):vec3(.18,.80,1.); c+=nc*co*q*fz*.75; al=max(al,co*q*fz*.55); }
 if(r3>.50){ float h3=h2+h*(.25+.30*r2),b=smoothstep(.0030,.0,length(vec2(f*6.2832/n,el-h3)))*(.5+.5*sin(uT*1.7+k)); c+=vec3(1.,.20,.28)*b*fz; al=max(al,b*.7*fz); }
}
void main(){ vec3 d=normalize(vD); float el=asin(clamp(d.y,-1.,1.))-uOriE; if(uSpec.x>.5)el=-el; float az=atan(d.x,-d.z),A=az*.15915494; vec3 c=volta(el*1.05); float al=0.,px=length(fwidth(d))*.72+.0002;
 // nebulosa: veli viola e rosa, più vivi di notte
 float n1=texture(uRumo,vec2(A*2.+.13,el*.31+.2)).b,n2=texture(uRumo,vec2(A*5.-uT*.0005,el*.83+.6)).b,n3=texture(uRumo,vec2(A*11.+.4,el*1.7)).b; float ne=smoothstep(.46,.86,n1*.62+n2*.38)*smoothstep(.10,.55,el); c+=mix(vec3(.10,.03,.30),vec3(.34,.05,.26),smoothstep(.35,.7,n2))*ne*(.35+.9*uNotte)*(.7+.6*n3);
 // stelle: fitte e minute, qualcuna più grande
 float ns=uNotte*smoothstep(.06,.34,el); if(ns>.01){ for(int i=0;i<2;i++){ float s=i==0?62.:24.; vec2 q=vec2(az,el)*s,k=floor(q),f=fract(q)-.5; float r=h21(k+float(i)*7.); if(r>(i==0?.55:.80)){vec2 of=(vec2(h21(k+3.1),h21(k+8.7))-.5)*.7; vec2 z=f-of; float tw=.62+.38*sin(uT*(.8+r*2.6)+r*40.),ra=max(i==0?.045:.040,px*s*.9); float b=smoothstep(ra,.0,length(z)); if(i==1)b=max(b,max(smoothstep(.014,.0,abs(z.x))*smoothstep(.17,.0,abs(z.y)),smoothstep(.014,.0,abs(z.y))*smoothstep(.17,.0,abs(z.x)))*.55); c+=mix(vec3(.78,.84,1.),vec3(1.,.78,.98),r)*b*tw*ns*(i==0?.70:1.);} } }
 // aurora: tende morbide
 float av=uAur*(.18+.82*uNotte); if(av>.01){ float a1=texture(uRumo,vec2(A+uT*.004,.31+uT*.002)).b,a2=texture(uRumo,vec2(A*3.-uT*.006,.71)).b; float y0=.34+(a1-.5)*.42; float y=(el-y0)/(.20+.22*a2); float te=smoothstep(0.,.10,y)*exp(-max(y,0.)*2.3); float st=.55+.45*texture(uRumo,vec2(A*11.+uT*.01,.12)).b; vec3 ac=mix(vec3(.10,.80,.95),vec3(.55,.22,1.),s01(y*.75)); ac=mix(ac,vec3(1.,.32,.80),s01(y-.9)); float te2=smoothstep(0.,.08,(el-y0-.20)/.3)*exp(-max((el-y0-.20)/.3,0.)*3.)*a2; c+=(te*st+te2*.7)*ac*av*.80; al=max(al,te*av*.26); }
 // il pianeta: grande, rosa, mezzo immerso nella foschia, con l'anello
 if(uPian>.01){ vec2 q=(vec2(az,el)-vec2(.30,.205))/(.175*uPian); float r=length(q); float su=smoothstep(-.02,.13,el); if(r<1.){ vec3 n=vec3(q,sqrt(1.-r*r)); vec2 s=vec2(q.x*.8+.6*q.y,q.y*1.3-q.x*.45); float b=texture(uRumo,vec2(s.x*.10+uT*.0006,s.y*.42)).b,b2=texture(uRumo,vec2(s.x*.3-uT*.001,s.y*1.1+.3)).b,b3=texture(uRumo,s*.55+.17).b; vec3 pc=mix(vec3(.50,.30,.86),vec3(.86,.46,.94),smoothstep(.30,.70,b)); pc=mix(pc,vec3(1.,.66,.90),smoothstep(.55,.85,b2)*.5); pc*=.90+.20*b3; pc=lin(pc); float lu=s01(dot(n,normalize(vec3(.62,.50,.55)))*1.15+.10); vec3 on=pc*(lu*1.12+.10)+pow(1.-n.z,3.)*lin(vec3(1.,.62,.95))*.85*lu; on=mix(on,mix(uOriz,uZen,.35),(1.-uNotte)*(.16+.50*(1.-lu))); c=mix(c,on,smoothstep(1.,.99,r)*mix(.25,1.,su)); al=max(al,.10*uNotte); } else c+=lin(vec3(.86,.45,1.))*exp(-(r-1.)*4.2)*.26*(.5+.5*uNotte)*su;
  vec2 e=vec2(q.x*.93+q.y*.36,(q.y*.93-q.x*.36)/.27); float rr=length(e); bool davanti=e.y<0.; float an=smoothstep(1.28,1.34,rr)*smoothstep(1.92,1.84,rr)*(.55+.45*sin(rr*46.))*(r<1.&&!davanti?0.:1.); c=mix(c,mix(lin(vec3(1.,.80,1.)),uOriz,(1.-uNotte)*.35),an*.42*su); }
 // nuvole a strisce, accese da sotto dalla città
 { float a=texture(uRumo,vec2(A*3.+uT*.0011,el*2.1+.05)).b,b=texture(uRumo,vec2(A*8.+uT*.0019,el*5.2+.4)).b,z=texture(uRumo,vec2(A*21.,el*11.)).b,m=a*.58+b*.30+z*.12; float fa=smoothstep(.03,.13,el)*smoothstep(.50,.20,el),k=smoothstep(.535,.70,m)*fa,bo=smoothstep(.535,.60,m)*smoothstep(.72,.60,m)*fa; vec3 nc=mix(mix(uOriz,uBas,.62),uZen,smoothstep(.12,.45,el)*.45); c=mix(c,nc*1.06+vec3(.02,.0,.03),k*.62); c+=mix(uBas,vec3(1.,.42,.80),.4)*bo*.16; }
 // monti e tre file di torri, dalla più lontana alla più vicina
 { float h=.030+.075*texture(uRumo,vec2(A*3.+.31,.47)).b+.022*texture(uRumo,vec2(A*17.,.83)).b,q=smoothstep(h+px,h-px,el); c=mix(c,mix(mix(uBas,uOriz,.6),uZen,.30),q*.72); al*=1.-q; }
 torri(c,al,A,el,150.,.105,11.,.66,px); torri(c,al,A+.004,el,96.,.150,23.,.42,px); torri(c,al,A+.0017,el,62.,.170,37.,.20,px);
 // fasci di luce che spazzano il cielo
 for(int i=0;i<4;i++){ float I=float(i),b0=-2.35+I*1.47,an=sin(uT*(.11+.03*I)+I*2.1)*.42,dx=mod(az-b0+3.14159,6.28318)-3.14159; float t=dx*cos(an)-el*sin(an),l=dx*sin(an)+el*cos(an); if(l>0.){ float w=.006+l*.045; c+=mix(vec3(.45,.25,1.),vec3(.25,.65,1.),fract(I*.5+.1))*exp(-t*t/(w*w))*smoothstep(.95,.0,l)*smoothstep(.0,.08,l)*.11*uNotte; } }
 // vetture che passano fra le torri
 for(int i=0;i<3;i++){ float I=float(i),y=.055+.034*I,v=mod(I,2.)*2.-1.,x=A*46.+uT*v*(.16+.05*I)+I*7.,k=mod(floor(x),46.),f=(fract(x)-.5)*.1366; if(h21(vec2(k,I+61.))>.52){ float yy=y+.010*(h21(vec2(k,I+71.))-.5); float ra=max(.0017,px*1.1),g=smoothstep(ra,0.,length(vec2(f,el-yy))),co=smoothstep(ra*.8,0.,abs(el-yy))*smoothstep(.030,0.,abs(f+v*.030))*step(0.,-f*v-.0)*.35; vec3 lc=v>0.?vec3(1.,.30,.35):vec3(.85,.92,1.); c+=lc*(g+co)*(.35+.65*uNotte); al=max(al,g*.8*uNotte); } }
 // foschia luminosa ai piedi della città
 c=mix(c,mix(uBas,uOriz,.30)*1.04,exp(-max(el,0.)*26.)*.70); if(el<0.){ c=mix(uBas,uOriz,.30)*1.04; al=0.; }
 o=vec4(gam(min(c,vec3(1.2))),max(al,step(.5,uSpec.x))); }`;
export function creaCielo() {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); g.setDrawRange(0, 3); const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: V_CIELO, fragmentShader: F_CIELO, uniforms: { ...U, ...UA }, depthWrite: false, depthTest: true, side: T.DoubleSide }); const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 50; o.userData.rif = false; o.matrixAutoUpdate = false; return o;
}
/** l'orizzonte del mondo curvo sta sotto quello vero: il cielo scende con lui */
export function orizzonte(cam) {
  const h = Math.max(1, cam.position.y - U.uCur.value.y * 0 - 2), k = Math.max(U.uCur.value.z, 1e-4); UA.uOriE.value = -Math.atan(2 * Math.sqrt(h * k)) * .92; UA.uInv.value.copy(cam.projectionMatrix).multiply(M1.copy(cam.matrixWorldInverse).setPosition(0, 0, 0)).invert();
}
const M1 = new T.Matrix4();
