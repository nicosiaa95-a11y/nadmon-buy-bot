// Fabbrica dei materiali. Un solo programma "morbido" con poche varianti, più la sua versione per la mappa delle ombre.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { COMUNE, VERT, LUCE } from './glsl.js';
import { Cielo } from './ora.js';

const VS = `${COMUNE}${VERT}
in vec4 color; in vec4 extra; in vec2 uv; out vec3 vW; out vec3 vN; out vec4 vC; out vec4 vE; out vec2 vU;
#ifdef VELO
invariant gl_Position; out vec2 vV;
#endif
#ifdef OGG
uniform vec4 uOgg;
#endif
void main(){ mat3 R; vec3 w=mondo(position,R,extra.y/255.); vW=w; vN=R*normal; vC=color; vE=extra;
#ifdef VELO
#ifdef IST
 vV=aTinta.ar; /* qui la tinta porta quanto velo c'è e quanto è già svanito tutto */
#else
 vV=vec2(1.,0.);
#endif
#elif defined(IST)
 vC.rgb*=aTinta.rgb;
#endif
#ifdef SUOLO
 vU=extra.y>.5?uv*(1./1024.):w.xz*.25;
#else
 vU=uv*(1./1024.);
#endif
 gl_Position=schermo(w);}`;

const FS = `${COMUNE}${LUCE}
uniform sampler2DArray uMat; uniform highp sampler2D uRumo; in vec3 vW; in vec3 vN; in vec4 vC; in vec4 vE; in vec2 vU; out vec4 o;
#ifdef OGG
uniform vec4 uOgg; // tinta sovrapposta (rgb) e quanto
#endif
#ifdef VELO
uniform vec4 uBuco; in vec2 vV; // centro e raggio in pixel, profondità di chi gioca; quanto è entrato il velo, quanto svanisce tutto intero
#endif
#ifdef SUOLO
uniform sampler2D uRifl; uniform vec2 uPx; uniform vec4 uBagn; uniform vec3 uZen,uOriz,uBas; // pavimento lucido: riflesso, quota del piano che riflette e quanto, colori del cielo
float hh(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
vec4 esa(vec2 p){const vec2 s=vec2(1.,1.7320508);vec4 h=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5,k=vec4(p-h.xy*s,p-(h.zw+.5)*s);return dot(k.xy,k.xy)<dot(k.zw,k.zw)?vec4(k.xy,h.xy):vec4(k.zw,h.zw+.5);}
float esaD(vec2 p){p=abs(p);return max(dot(p,vec2(.5,.8660254)),p.x);}
#endif
#ifdef STANZA
uniform sampler2D uPav,uMur; uniform highp sampler2D uRifl; uniform vec4 uPavi; uniform vec2 uPx; // riflesso del pavimento, griglia, c'è il riflesso
#endif
#ifdef ARTE
uniform sampler2D uArte;
#endif
// il legno dipinto lascia intravedere appena le venature, quello naturale le mostra tutte
vec3 tinto(vec3 c,vec3 t,float st){ if(st==5.){ float w=smoothstep(.0,.10,min(c.r-c.g,c.g-c.b))*smoothstep(.98,.78,c.g); t=mix(vec3(.5)+(t-.5)*.26,t,w);} return c*t*2.; }
void main(){ vec3 N=normalize(vN),V=normalize(uCam-vW); float st=floor(vE.x+.5),luce=vE.z/255.,luc=vE.w/255.,luc0=luc,ao=vC.a; vec4 t; vec3 g;
#ifdef RIFL
 if(vW.y<uSpec.y+.03)discard;
#endif
#ifdef SUOLO
 vec2 q=(vW.xz-uMappa.xy)*uMappa.zw; t=texture(uMat,vec3(vU,st)); g=vC.rgb*t.rgb*2.; float sott=0.,bag=0.; vec3 lume=vec3(0.),alo=vec3(0.); vec2 pende=vec2(0.);
 if(st==1.){ // giardini scuri con i puntini che brillano; le strade sono lastre esagonali lucide fra due cordoli chiari, con un filo di luce incassato
  vec4 su=texture(uSuolo,q); vec2 X=vW.xz; float pia=smoothstep(.80,.97,N.y); ao*=mix(1.,su.r,pia); vec3 t2=texture(uMat,vec3(vU.yx*.43+.37,1.)).rgb; vec4 r1=texture(uRumo,X*.043),r2=texture(uRumo,X*.19+.3);
  float fili=(t.g+t2.g-1.)*.9,ds=(su.b-.5)*3.2,fw=length(fwidth(X))*.55+.0015,ty=smoothstep(.35,.65,su.a),s=smoothstep(-fw,fw,ds+fili*.10)*pia,L0=.300;
  float on=.5+.5*sin(X.x*.13+1.9*sin(X.y*.05)+.7)*cos(X.y*.11-.4),on2=.72+.28*sin(X.x*.45+X.y*.38-uT*1.3); vec3 led=mix(mix(vec3(.50,.20,1.),vec3(.10,.78,1.),smoothstep(.34,.66,on)),vec3(1.,.50,.14),ty);
  g=vC.rgb*mix(t.rgb,t2,.40)*2.; g*=mix(vec3(.74,.86,1.12),vec3(1.16,1.04,.92),smoothstep(.25,.75,su.g)); g*=1.-.30*smoothstep(-.50,.0,ds)*pia*(1.-s);
  { vec2 z=X*2.1,k=floor(z); float r=hh(k),am=smoothstep(.0,.10,.16-fw); if(r>.84&&am>.01&&s<.5){ vec2 of=(vec2(hh(k+3.1),hh(k+7.7))-.5)*.62; float d=length(fract(z)-.5-of),b=smoothstep(.060+fw*2.,.012,d)*(.25+.75*s01(sin(uT*(.5+r*.9)+r*90.)*.7+.5)); lume+=mix(vec3(.10,.95,.85),vec3(.75,.35,1.),step(.93,r))*b*am*pia*(1.-s)*(.25+.75*uNotte); } }
  if(s>.001){
   float LW=.032,cur=smoothstep(.245+fw,.245-fw,ds),gola=smoothstep(.235-fw,.250+fw,ds)*smoothstep(.372+fw,.352-fw,ds);
   vec4 h=esa(X/1.06); float e=(.5-esaD(h.xy))*1.06,id=hh(h.zw+3.7),id2=hh(h.zw*1.7+9.1),ju=smoothstep(.017+fw,.017-fw*.5,e)*min(1.,.030/fw),bev=smoothstep(.070,.026,e)*(1.-ju)*min(1.,.05/fw);
   vec3 p=mix(vec3(.135,.108,.235),vec3(.225,.182,.360),id); p=mix(p,vec3(.300,.205,.480),step(.90,id2)*.8); p*=.90+.24*r2.b; pende=(vec2(id,id2)-.5)*.022; float ve=abs(texture(uRumo,X*.115+id*7.).b-.52); p=mix(p,vec3(.56,.49,.78),smoothstep(.020+fw*.10,.0,ve)*.42*step(.40,id)*(.4+.6*id2)); p+=bev*vec3(.075,.065,.105); p=mix(p,vec3(.045,.032,.095),ju);
   vec3 gh=vec3(.215,.178,.335)*texture(uMat,vec3(X*.27,3.)).rgb*2.; p=mix(p,gh,ty);
   float cs=s01(ds/.245); vec3 cc=vec3(.735,.685,.880)*(.70+.40*smoothstep(.0,.22,cs)*smoothstep(1.06,.80,cs))*(.94+.12*r2.g); p=mix(p,cc,cur); p=mix(p,vec3(.040,.028,.085),gola); g=mix(g,p,s);
   // fughe accese: pochi lati di esagono, come piste di un circuito, e qualche lastra intarsiata
   vec2 z=h.xy; vec3 ax=vec3(z.x,dot(z,vec2(.5,.8660254)),dot(z,vec2(-.5,.8660254))),aa=abs(ax); vec2 nn=aa.x>=aa.y&&aa.x>=aa.z?vec2(sign(ax.x),0.):aa.y>=aa.z?vec2(.5,.8660254)*sign(ax.y):vec2(-.5,.8660254)*sign(ax.z); vec2 mid=X/1.06-z+nn*.5; float em=hh(floor(mid*4.+.5)+17.),pav=(1.-cur)*(1.-gola)*(1.-ty)*s*smoothstep(.36,.46,ds);
   float acc1=step(.945,em)*(.45+.55*s01(sin(uT*.9+em*400.)*.8+.5)),lin1=smoothstep(.030+fw,.004,e)*min(1.,.05/fw); lume+=mix(vec3(.42,.18,1.),vec3(.10,.72,1.),step(.972,em))*lin1*acc1*pav*.95; lume+=mix(vec3(.42,.18,1.),vec3(.10,.72,1.),step(.972,em))*exp(-e*13.)*acc1*pav*.10;
   float ri=abs(.5-e/1.06-.27)*1.06; lume+=mix(vec3(1.,.46,.13),vec3(.62,.22,1.),step(.982,id2))*(smoothstep(.020+fw,.004,ri)*min(1.,.03/fw)*.8+exp(-ri*22.)*.10)*step(.965,id2)*pav;
   // il filo di luce e il suo alone su cordolo e lastre
   float tr=mix(1.,smoothstep(.0,.06,abs(fract((X.x-X.y)*.62)-.5)-.17),ty),l=smoothstep(LW+fw,LW-fw*.6,abs(ds-L0))*min(1.,.05/fw+.35); lume+=led*l*tr*on2*s*mix(1.,.8,ty); alo+=led*exp(-abs(ds-L0)*mix(7.5,10.,ty))*tr*on2*s*.62;
   bag=pav*(.62+.38*smoothstep(.38,.62,r1.b))*(1.-ju*.7)+cur*s*.16; luc=mix(luc,mix(.30,.85,pav),s); t.a=mix(t.a,.8,s); st=mix(st,2.,step(.5,s)); ao=mix(ao,ao*(1.-.45*gola),s);
  } else alo+=led*exp(-abs(ds-L0)*5.5)*on2*pia*.40; }
 else if(st==12.){ sott=uLago.x-vW.y; float b=smoothstep(-.30,.02,sott); g*=mix(vec3(1.),vec3(.74,.70,.78),b); luc=max(luc,b*.35*step(sott,.05)); ao*=mix(1.,texture(uSuolo,q).r,step(sott,.4)); }
#elif defined(ARTE)
 t=vec4(texture(uArte,vU).rgb,.5); g=t.rgb;
#elif defined(STANZA)
 float lum=0.; if(st==20.){ t=texture(uPav,vU); lum=s01((1.-t.a)*2.); t.a=1.; g=vC.rgb*t.rgb; if(uPavi.y>0.){ vec2 k=vW.xz*2.,e=abs(fract(k-.5)-.5)/fwidth(k); g=mix(g,vec3(1.),uPavi.y*(1.-s01(min(e.x,e.y)-.2))); } } else if(st==21.){ t=texture(uMur,vU); lum=s01((1.-t.a)*2.); t.a=.5; g=vC.rgb*t.rgb; } else { t=texture(uMat,vec3(vU,st)); g=tinto(vC.rgb,t.rgb,st); }
 if(vW.y<.06)ao*=mix(1.,texture(uSuolo,(vW.xz-uMappa.xy)*uMappa.zw).r,smoothstep(.5,.8,N.y));
#else
 t=texture(uMat,vec3(vU,st)); g=tinto(vC.rgb,t.rgb,st);
#endif
#ifdef SPENTO
 luce=0.;
#endif
#ifdef OGG
 g=mix(g,uOgg.rgb,uOgg.a);
#endif
 float vetro=step(.97,luce)*step(.75,luc)*step(luc,.85); if(vetro>.5){ // finestre: di giorno vetro celeste con un riflesso, di notte luce calda
  float q=fract((vW.x+vW.z)*.62+vW.y*.55),ri=smoothstep(.0,.05,q)*smoothstep(.30,.25,q)*.55+smoothstep(.36,.39,q)*smoothstep(.46,.43,q)*.40; g=mix(mix(vec3(.50,.74,.93),vec3(.66,.88,.98),s01(N.y+.5+ri*.4))+ri*.30,g,smoothstep(.15,.6,uNotte)); luce*=.12+.88*smoothstep(.15,.6,uNotte); }
 vec3 alb=lin(clamp(g,0.,1.)); float mor=.30,vel=.35,tra=0.;
 if(st==9.||st==16.){mor=.55;vel=.55;tra=.55;} else if(st==1.){mor=.35;vel=.5;} else if(st==13.||st==15.||st==8.){mor=.45;vel=.95;} else if(st==10.){vel=.15;}
 luc*=smoothstep(.15,.85,t.a)*.6+.4; vec3 c=illumina(alb,N,V,vW,ao,mor,vel,luc,tra);
#ifdef SUOLO
 if(bag>.003){ // lastre bagnate: il riflesso vero quando c'è lo specchio, e per tutti le scie lunghe che i lampioni lasciano sul lucido
  float nv=s01(dot(N,V)),fr=(.13+.72*pow(1.-nv,2.5))*bag; vec2 on=(texture(uRumo,vW.xz*.31).rg-.5)*.030+pende; vec3 rr=reflect(-V,normalize(N+vec3(on.x,0.,on.y)*1.6)); float ry=rr.y; vec3 rc=mix(uBas,mix(uOriz,uZen,smoothstep(.10,.75,ry)),smoothstep(-.02,.24,ry)),sc=vec3(0.); vec2 dr=rr.xz/max(ry,.09);
  for(int i=0;i<4;i++){ float h=.35+.95*float(i); vec4 l=texture(uLamp,(vW.xz+dr*h-uMappa.xy)*uMappa.zw); float m=max(l.r,max(l.g,l.b)); sc+=l.rgb*m*m*m*smoothstep(2.6,1.2,abs(vW.y-(l.a*24.-4.)))*(1.-.16*float(i)); }
  float k=uBagn.y*smoothstep(.35,.12,abs(vW.y-uBagn.x)); if(k>.01){ vec2 p=gl_FragCoord.xy*uPx+on*vec2(.55,1.); vec3 z=lin(texture(uRifl,p).rgb)*.34; for(int i=1;i<4;i++){ vec2 e=vec2(.0008,.0052)*float(i); z+=(lin(texture(uRifl,p+e).rgb)+lin(texture(uRifl,p-e).rgb))*(.17-.035*float(i)); } z*=1.+1.7*max(z.r,max(z.g,z.b)); rc=mix(rc,z,k); }
  c=mix(c,rc,s01(fr)); c+=sc*uNotte*bag*(.30+.95*pow(1.-nv,2.))*mix(1.,.55,k); }
 c+=alb*alo*(.9+1.3*uNotte)+alo*.05*uNotte;
 if(sott>0.){ vec2 z=vW.xz*.13; float ca=min(texture(uRumo,z+uT*.013).a,texture(uRumo,z*1.21-uT*.011+.4).a); c+=alb*uSoleC*ca*1.1*exp(-sott*.7)*smoothstep(0.,.25,sott); }
#endif
#ifdef STANZA
 luce=max(luce,lum*.95); if(st==20.&&uPavi.z>.5){ float f=1.-s01(dot(N,V)); f*=f; vec2 p=gl_FragCoord.xy*uPx,k=uPx*(2.5+uPavi.w*5.); p.y+=(t.a-.5)*uPavi.w*.030; p.x+=(t.g-.5)*uPavi.w*.012; vec3 r=lin((texture(uRifl,p+k).rgb+texture(uRifl,p-k).rgb+texture(uRifl,p+vec2(k.x,-k.y)).rgb+texture(uRifl,p+vec2(-k.x,k.y)).rgb)*.25); c+=r*uPavi.x*(.30+1.2*f)*(.5+.5*t.a)*ao; }
#endif
 // i tubi al neon (luce piena, senza lucido) hanno il cuore chiaro e il colore sui bordi
 float neon=step(.90,luce)*step(luc0,.06)*step(st,.5),lg=mix(LUCE_G,.80,neon),acc=luce*(lg+(1.-lg)*uNotte); vec3 lc=alb*(1.45+.35*uNotte)*(1.-.30*vetro); if(neon>.5){float q=s01(dot(N,V)); q*=q; lc=mix(alb*1.18,alb*1.02+.10,q*q*.75);} c=mix(c,lc,s01(acc)); acc*=1.-.42*vetro;
#ifdef SUOLO
 { float m=max(lume.r,max(lume.g,lume.b)); c=mix(c,lume*(1.15+.25*uNotte),s01(m*1.2)); acc=max(acc,m*(.55+.45*uNotte)); }
#endif
 c=nebbia(c,vW); o=vec4(gam(tono(c)),max(s01(acc)*.9,step(.5,uSpec.x)));
#ifdef VELO // davanti a chi gioca: gli alberi si velano tutti, pareti e tetti si aprono in un cerchio sfumato; ciò che è addosso alla telecamera svanisce
 vec2 bq=(gl_FragCoord.xy-uBuco.xy)/max(uBuco.z,1.); float via=smoothstep(6.4,3.2,1./gl_FragCoord.w)*.96;
#if VELO==2
 via=max(via,vV.x*.76);
#else
 if(gl_FragCoord.z<uBuco.w)via=max(via,vV.x*(1.-smoothstep(.62,1.,dot(bq,bq))));
#endif
 o.a=1.-max(via,vV.y);
#endif
}`;
export const OVS = `${COMUNE}${VERT} in vec4 extra; uniform mat4 uOmM2; void main(){mat3 R; vec3 w=mondo(position,R,extra.y/255.);
#ifdef SUOLO
 w=(modelMatrix*vec4(position,1.)).xyz;
#endif
 gl_Position=uOmM2*vec4(w,1.); }`, OFS = `precision mediump float; out vec4 o; void main(){o=vec4(1.);}`;

export const OPZ = { OMBRE: 1 }, UA0 = { uRumo: { value: null }, uBagn: { value: new T.Vector4(0, 0, 0, 0) } };
/** la stanza: disegno del pavimento e della carta da parati, riflesso */
export const UST = { uPav: { value: null }, uMur: { value: null }, uPavi: { value: new T.Vector4(0, 0, 0, 0) }, uRifl: { value: null }, uPx: { value: new T.Vector2(1, 1) } };
const cache = new Map(), tutti = new Set();
/** via da un materiale fatto apposta (quadri, evidenziati) */
export const lascia = m => { tutti.delete(m); m.dispose(); };
/** var: {IST,OSSA,VENTO,SUOLO,OGG,VELO,FONDO,STANZA,ARTE,SPENTO,lato}. VELO = trasparenza dolce (1 cerchio, 2 tutto), con FONDO che prima ne scrive la sola profondità. LUCE_G = quanta luce propria resta di giorno */
export function materia(v = {}) {
  const k = JSON.stringify(v), solo = v.OGG || v.ARTE, h = cache.get(k); if (h && !solo) return h;
  const def = { LUCE_G: (v.LUCE_G ?? .45).toFixed(2), OMBRE: OPZ.OMBRE }; for (const n of ['IST', 'OSSA', 'VENTO', 'SUOLO', 'OGG', 'RIFL', 'VELO', 'STANZA', 'ARTE', 'SPENTO']) if (v[n]) def[n] = +v[n];
  const un = { ...U }; if (v.SUOLO) Object.assign(un, { uRumo: UA0.uRumo, uBagn: UA0.uBagn, uRifl: UST.uRifl, uPx: UST.uPx, uZen: { value: Cielo.z }, uOriz: { value: Cielo.r }, uBas: { value: Cielo.b } }); if (v.STANZA) Object.assign(un, UST); if (v.ARTE) un.uArte = { value: null }; if (v.OGG) un.uOgg = { value: new T.Vector4(0, 0, 0, 0) };
  const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, defines: def, uniforms: un, side: v.lato === 2 ? T.DoubleSide : T.FrontSide }); if (v.VELO) { m.transparent = true; m.depthWrite = false; m.blending = T.CustomBlending; m.blendSrc = T.SrcAlphaFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor; if (v.FONDO) { m.fragmentShader = 'precision mediump float; out vec4 o; void main(){o=vec4(0.);}'; m.colorWrite = false; m.depthWrite = true; m.blending = T.NoBlending; } } m.userData.v = v; tutti.add(m); if (!solo) cache.set(k, m); return m;
}
const oc = new Map(); export const UO = { uOmM2: { value: new T.Matrix4() } };
/** RETRO: solo le facce interne fanno ombra (edifici chiusi): niente righe sulle pareti al sole */
export function materiaOmbra(v = {}) {
  const k = [v.IST, v.OSSA, v.VENTO, v.SUOLO, v.lato, v.RETRO].map(x => +(x || 0)).join(), h = oc.get(k); if (h) return h; const def = {}; for (const n of ['IST', 'OSSA', 'VENTO', 'SUOLO']) if (v[n]) def[n] = 1;
  const un = { ...U, ...UO };
  const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: OVS, fragmentShader: OFS, defines: def, uniforms: un, side: v.RETRO ? T.BackSide : T.DoubleSide, colorWrite: false }); oc.set(k, m); return m;
}
export function qualitaOmbre(n) { OPZ.OMBRE = n; for (const m of tutti) if (m.defines.OMBRE !== n) { m.defines.OMBRE = n; m.needsUpdate = true; } }
export const registra = m => { tutti.add(m); return m; };
