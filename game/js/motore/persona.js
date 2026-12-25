// Le persone del Rift. Un corpo solo, con proporzioni libere; il viso è disegnato nello shader da numeri (forma degli occhi, iride, pupilla, ciglia, sopracciglia,
// bocca, guance, segni); capelli e vestiti sono pezzi tinti e fusi in una sola mesh. Fantasie e finiture delle stoffe si calcolano sul tessuto, senza immagini.
import * as T from '../../vendor/three.js';
import { COMUNE, VERT, LUCE } from './glsl.js';
import { Figura, NOSSA, OSSI } from './figura.js';
import { OCCHI_F, SOPRA_F, BOCCA_F } from '../data/viso.js';
import { STAMPE } from './stampe.js';
const VS = `${COMUNE}${VERT}
in vec4 color; in vec4 extra; in vec2 uv; out vec3 vW; out vec3 vN; out vec4 vC; out vec4 vE; out vec2 vU; out vec3 vP; out vec3 vR; out float vA; flat out vec4 vB;
void main(){ mat3 R; vec3 w=mondo(position,R,0.); vW=w; vN=R*normal; vC=color; vE=extra; vU=uv*(1./1024.); vP=position*uQ.w+uQ.xyz; bool ca=abs(extra.x-13.)<.5; vR=ca?R*(extra.yzw/127.5-1.):normal;
 vec4 br=step(5.5,skinIndex)*step(skinIndex,vec4(11.5)); vA=dot(br,skinWeight); float k=uv.x+32768.; vB=extra.x>12.5&&extra.x<14.5?vec4(0.):vec4(floor(k/2048.)/31.,mod(floor(k/32.),64.)/63.,mod(k,32.)/31.,uv.y); gl_Position=schermo(w);}`;
const FS = `${COMUNE}${LUCE}
uniform sampler2DArray uMat; in vec3 vW; in vec3 vN; in vec4 vC; in vec4 vE; in vec2 vU; in vec3 vP; in vec3 vR; in float vA; flat in vec4 vB; out vec4 o;
uniform float uSfu; uniform vec4 uVis,uSgu,uCig,uOgg; // palpebre, bocca, sorriso · sguardo, pupilla, occhi felici · sopracciglia dell'umore · tinta sovrapposta
uniform vec4 uEa,uEb,uEc,uEd,uEe; // palpebra: quota, centro, curva dentro, curva fuori · inclinazione, spessore, coda, ciuffetto · bianco rx ry cy, fine fuori · posto x y, scala, ciglia sotto · fine dentro, piega, contorno
uniform vec4 uIg,uIf,uPu; uniform vec3 uIa[2],uIb[2],uBb; // iride: posto e raggi · taglio, sfumo, ventaglio, mezzaluna · pupilla: tipo, misura, riflesso, bagliore · colori sopra e sotto (0 sinistro, 1 destro)
uniform vec4 uCl,uOb,uSa,uSb,uSc,uBa,uBc,uGa,uNa,uSg,uSl,uPe,uCp; uniform vec4 uPt,uBi,uPc; // disegno sulla pelle, bianco dell'occhio, pupilla (a: prende un po' della tinta dell'iride) · ciglia · ombretto · sopracciglia (dentro x, fuori x, y, y) · (arco, spessori, taglio) · colore · bocca (tipo, larghezza, quota, rossetto) · colore · guance · naso, lentiggini, barba rasata, tipo guance · segno · lato e tipo · pelle · capelli
float sEl(vec2 p,vec2 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-3);}
float bor(float d,float w){return smoothstep(w,-w,d);}
float gau(float x){return exp(-x*x);} float smn(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*s01(dot(q,d)/dot(d,d)));}
float hsh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float stl(vec2 p,float r){ const vec2 k=vec2(.80902,-.58779),q=vec2(-.80902,-.58779); p.x=abs(p.x); p-=2.*max(dot(k,p),0.)*k; p-=2.*max(dot(q,p),0.)*q; p.x=abs(p.x); p.y-=r; const vec2 b=.46*vec2(.58779,.80902)-vec2(0.,1.); float h=clamp(dot(p,b)/dot(b,b),0.,r); return length(p-b*h)*sign(p.y*b.x-p.x*b.y);} // stella a cinque punte
float cuo(vec2 p,float r){ p/=r; p.y+=.55; p.x=abs(p.x); float d=p.y+p.x>1.?length(p-vec2(.25,.75))-.3536:min(length(p-vec2(0.,1.)),length(p-.5*max(p.x+p.y,0.)))*sign(p.x-p.y); return d*r;}
float rom(vec2 p,vec2 r){p=abs(p)/r;return (p.x+p.y-1.)*min(r.x,r.y)*.75;}
float qua(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float cnd(vec2 p,float h,float w,float a){return min(qua(p,vec2(w,h)),qua(p-vec2(0.,a),vec2(w*.22,h*1.75)));} // candela di un grafico
float cB(float s){float d=s-uEa.y;return uEa.x-(d<0.?uEa.z:uEa.w)*d*d+uEb.x*s+uEb.z*pow(s01((s-uEc.w+.026)/.026),1.6);}
float cS(float s){float x=(s-.5*(uEc.w+uEe.x))/(.5*(uEc.w-uEe.x));x*=x;return uEb.y*max(1.-x*x*x,0.);}
// pupilla: 0 tonda, 1 serratura, 2 fessura, 3 stella, 4 cuore, 5 diamante, 6 anello, 7 croce, 8 candela, 9 luna, 10 pixel, 11 nessuna
float pupi(vec2 h,int t){ if(t==0)return length(h*vec2(1.12,.94))-.0150; if(t==1)return smn(length(h-vec2(0.,.0105))-.0106,seg(h,vec2(0.,.0050),vec2(0.,-.0150))-.0056,.0030); if(t==2)return sEl(h,vec2(.0062,.0290)); if(t==3)return stl(h,.0205); if(t==4)return cuo(h,.0205); if(t==5)return rom(h,vec2(.0150,.0225)); if(t==6)return abs(length(h)-.0125)-.0038; if(t==7)return min(qua(h,vec2(.0040,.0165)),qua(h,vec2(.0130,.0040)))-.001; if(t==8)return cnd(h,.0110,.0072,0.); if(t==9)return max(length(h)-.0165,-(length(h-vec2(.0085,.0040))-.0140)); if(t==10)return min(qua(h,vec2(.0140,.0060)),qua(h,vec2(.0070,.0130))); return 1.; }
float rifl(vec2 l,int t,float px){ if(t==0)return max(max(bor(sEl(l-vec2(.0205,.0180),vec2(.0066,.0048)),px),bor(sEl(l-vec2(.0255,.0140),vec2(.0038,.0030)),px)),.86*bor(sEl(mat2(.86,-.5,.5,.86)*(l-vec2(.0215,-.0215)),vec2(.0058,.0028)),px)); if(t==1){vec2 k=l-vec2(-.0190,.0125); return bor(sEl(vec2(k.x+k.y*.25,k.y-k.x*.10),vec2(.0098,.0033)),px+.0004);} if(t==2)return max(bor(stl(l-vec2(-.0130,.0200),.0115),px),bor(length(l-vec2(.0140,-.0180))-.0036,px)); if(t==3)return max(bor(cuo(l-vec2(-.0125,.0190),.0125),px),bor(length(l-vec2(.0140,-.0180))-.0034,px)); if(t==4)return max(bor(length(l-vec2(-.0140,.0190))-.0088,px),bor(length(l-vec2(.0150,-.0170))-.0044,px)); if(t==5)return max(bor(rom(l-vec2(-.0125,.0190),vec2(.0070,.0125)),px),bor(rom(l-vec2(.0140,-.0170),vec2(.0035,.0060)),px)); return 0.; }
void segno(inout vec3 g,vec2 q,float px,float f){ int t=int(uSl.y+.5); if(t==0)return; float d=1.,lato=uSl.x; vec2 p=vec2(lato>1.5?abs(q.x):q.x*(lato>.5?-1.:1.),q.y); vec3 c=uSg.rgb; float a=1.;
 if(t==1)d=length(p-vec2(.1050,.9030))-.0042; // neo sotto l'occhio
 else if(t==2)d=length(p-vec2(.0450,.8440))-.0036; // neo vicino alla bocca
 else if(t==3){ vec2 k=mat2(.80,.60,-.60,.80)*(p-vec2(.1650,.8950)); d=min(abs(k.y)-.0022*(1.-s01(abs(k.x)/.034)),max(abs(abs(k.x)-.011)-.0013,abs(k.y)-.0075)); d=max(d,abs(k.x)-.034); } // cicatrice
 else if(t==4){ vec2 k=mat2(.88,.47,-.47,.88)*(p-vec2(.1560,.8940)); d=qua(k,vec2(.0260,.0070))-.0050; float b=qua(k,vec2(.0085,.0110)); g=mix(g,c,bor(d,px)*f); g=mix(g,mix(c,vec3(1.),.45),bor(max(b,d),px)*f); return; } // cerotto
 else if(t==5)d=stl(p-vec2(.1620,.9000),.0225);
 else if(t==6){ vec2 k=p-vec2(.1600,.9000); float u=cnd(k-vec2(-.0190,-.0060),.0085,.0062,0.),v=cnd(k-vec2(0.,.0030),.0120,.0062,0.),z=cnd(k-vec2(.0190,.0100),.0130,.0062,0.); g=mix(g,mix(c,vec3(.86,.16,.26),.92),bor(u,px)*f); d=min(v,z); } // candele: una rossa, due verdi
 else if(t==7)d=rom(p-vec2(.1620,.9000),vec2(.0155,.0215));
 else if(t==8){ vec2 k=p-vec2(.1620,.9000); d=min(max(rom(k-vec2(.004,.0085),vec2(.0110,.0200)),-k.y-.002),max(rom(k-vec2(-.004,-.0085),vec2(.0110,.0200)),k.y-.002)); } // fulmine
 else if(t==9){ vec2 k=p-vec2(.1180,.8980); d=max(length(k*vec2(1.,.92))-.0098,-1.); d=min(d,rom(k-vec2(0.,.0110),vec2(.0072,.0150))); } // lacrima
 else if(t==10)d=min(qua(p-vec2(.1650,.9120),vec2(.0270,.0042)),qua(p-vec2(.1650,.8960),vec2(.0270,.0042)))-.0012; // strisce
 else if(t==11){ vec2 k=p-vec2(.1620,.9000); d=max(length(k)-.0175,-(length(k-vec2(.0095,.0040))-.0150)); }
 else if(t==12)d=cuo(p-vec2(.1620,.9000),.0245);
 else if(t==13){ vec2 k=p-vec2(.1620,.9000); d=max(abs(length(k)-.0150)-.0030,-1.); d=min(d,qua(k,vec2(.0022,.0085))); } // moneta
 else if(t==14){ vec2 k=(p-vec2(.1620,.9000)); vec2 z=floor(k/.0090+.5); d=qua(k-z*.0090,vec2(.0040)); a=step(.45,hsh(z+7.))*step(abs(z.x),2.)*step(abs(z.y),1.); } // pixel
 else if(t==15)d=max(abs(q.y-.9480)-.0085,abs(q.x)-.0900); // striscia sul naso
 g=mix(g,c,bor(d,px)*a*f*uSg.a); }
void viso(inout vec3 g,inout float occ,inout float vero,float f){
 vec2 q=vP.xy; float px=max(fwidth(q.x),fwidth(q.y))*.75+.00025,dx=q.x>0.?1.:-1.,S=uEd.z,pe=px/S; vec2 aq=vec2(abs(q.x),q.y),e=(aq-uEd.xy)/S; float bl=max(q.x>0.?uVis.x:uVis.y,0.),feli=uSgu.w; vec3 pel=g;
 // guance, lentiggini, naso, ombra della barba
 if(uNa.w>.5){ vec2 gu=(aq-vec2(.162,.907))/(uNa.w>2.5?vec2(.031,.026):vec2(.060,.042)); float z=uNa.w>2.5?bor(length(gu)-1.,.06):exp(-dot(gu,gu)); g=mix(g,uGa.rgb,z*uGa.a*f); if(uNa.w>1.5&&uNa.w<2.5){ vec2 k=aq-vec2(.160,.908); float h=1.; for(int i=0;i<3;i++)h=min(h,seg(k,vec2(-.018+float(i)*.016,-.009),vec2(-.010+float(i)*.016,.009))-.0013); g=mix(g,uGa.rgb*.80,bor(h,px)*uGa.a*f);} }
 if(uNa.y>.5){ float d=1.; for(int i=0;i<7;i++){ float k=float(i); vec2 c=vec2(.036+.0165*k+.004*sin(k*4.7),.918+.0105*sin(k*2.6+1.)); d=min(d,length(aq-c)-(.0019+.0009*hsh(vec2(k,3.)))); } if(uNa.y>1.5)d=min(d,length(vec2(q.x,q.y-.9240))-.0022); g=mix(g,pel*vec3(.74,.52,.42),bor(d,px)*.72*f); }
 if(uNa.z>.01){ float m=smoothstep(.905,.855,q.y+.10*max(abs(q.x)-.07,0.))*(1.-exp(-dot((q-vec2(0.,.868))/vec2(.046,.012),(q-vec2(0.,.868))/vec2(.046,.012)))); m=max(m,exp(-pow((q.y-.8905)/.010,2.))*smoothstep(.055,.030,abs(q.x))*.8); g=mix(g,mix(g,uBb,.5)*vec3(.80,.78,.80),m*uNa.z*.55*(.8+.4*hsh(floor(q*900.)))*f); }
 { vec2 na=(q-vec2(0.,.9130))/vec2(.021,.015); g*=mix(vec3(1.),vec3(.985,.80,.73),exp(-dot(na,na))*.40*f); if(uNa.x>.5&&uNa.x<1.5)g=mix(g,min(pel*1.12+.08,1.),bor(length((q-vec2(.004,.9195))/vec2(1.15,1.))-.0030,.0022)*.65*f); else if(uNa.x>1.5&&uNa.x<2.5)g=mix(g,pel*vec3(.72,.44,.36),bor(seg(q,vec2(.0010,.9200),vec2(.0062,.9085))-.0011*(1.+.6*s01((.92-q.y)*80.)),px)*.85*f); else if(uNa.x>2.5&&uNa.x<3.5)g=mix(g,pel*vec3(.70,.42,.34),bor(length(vec2(abs(q.x)-.0070,(q.y-.9095)*1.3))-.0022,px)*.85*f); else if(uNa.x>3.5){ vec2 k=q-vec2(0.,.9130); g=mix(g,pel*vec3(1.,.66,.58),bor(sEl(k,vec2(.0125,.0090)),.0022)*.75*f); g=mix(g,min(pel*1.1+.14,1.),bor(sEl(k-vec2(.0030,.0036),vec2(.0036,.0020)),px)*.8*f);} }
 segno(g,q,px,f);
 // palpebra: ombretto, piega, velo caldo sopra le ciglia
 float su=cB(e.x),giu=uEc.z-uEc.y*sqrt(max(1.-e.x*e.x/(uEc.x*uEc.x),0.))+.012; float lid=mix(su,giu,bl); lid+=e.x*uCig.y*.35*(1.-bl)-.006*max(uVis.w-.4,0.)*(1.-bl); float th=cS(e.x);
 float so=e.y-lid-th; if(uOb.a>.01)g=mix(g,uOb.rgb,uOb.a*smoothstep(.030,.0,so)*step(-.004,so+th)*smoothstep(-.074,-.045,e.x)*smoothstep(.098,.066,e.x)*f);
 float pie=e.y-(uEa.x+uEb.y+.0068-6.4*(e.x+.004)*(e.x+.004))+.010*bl; g=mix(g,pel*vec3(.84,.58,.49),gau(pie/(pie>0.?.0046:.0014))*.52*uEe.y*smoothstep(-.068,-.052,e.x)*smoothstep(.020,-.012,e.x)*f); g*=mix(vec3(1.),vec3(.97,.74,.68),gau((e.y-uEa.x-.018)/.014)*.46*smoothstep(-.03,.05,e.x)*smoothstep(.100,.066,e.x)*f);
 // bianco dell'occhio e contorno
 vec2 k=vec2(e.x-.10*(e.y-uEc.z),e.y-uEc.z); float de=sEl(k,uEc.xy),d=max(de,e.y-lid),ap=(1.-step(.95,bl))*(1.-step(.5,feli));
 float bw=mix(0.,mix(.0024,.0098,smoothstep(-.045,.004,e.y)),smoothstep(-.030,.058,e.x)); float fa=max(max(de-bw,-de),e.y-lid); g=mix(g,mix(vec3(.30,.115,.080),vec3(.37,.150,.115),smoothstep(-.05,-.005,e.y)),bor(fa,pe)*smoothstep(-.034,.0,e.x)*.92*uEe.z*ap*f);
 vec3 bi=mix(vec3(.975,.950,.930),vec3(.80,.72,.70),smoothstep(-.030,.0,e.y-lid+.004)); bi=mix(bi,vec3(.86,.77,.72),smoothstep(-.012,.0,de))*uBi.rgb;
 // iride
 vec2 i=vec2(e.x-uIg.x-uSgu.x*dx,e.y-uIg.y-uSgu.y); float ir=sEl(i,uIg.zw),v=i.y/uIg.w; bool az=q.x>0.; vec3 A=az?uIa[0]:uIa[1],Bc=az?uIb[0]:uIb[1];
 vec3 ic=A*mix(1.13,.46,smoothstep(-.28,.72,v)); ic=mix(ic,min(A*1.12+vec3(.10,.09,.05),1.),smoothstep(uIf.x+.55,uIf.x+.05,v)*.42); float sot=smoothstep(uIf.x+uIf.y,uIf.x-uIf.y,v-.10*pow(abs(i.x)/uIg.z,2.)+.035*sin(i.x*430.+1.)+.02*sin(i.x*910.)); vec3 lo=Bc*mix(1.,.80,smoothstep(-.62,-1.,v));
 float ve=.0095+.46*max(-i.y-.012,0.); lo=mix(lo,min(Bc*.55+.48,1.),bor(abs(i.x)-ve,.0024+pe)*smoothstep(-1.02,-.74,v)*(uIf.z>1.?0.:uIf.z)); ic=mix(ic,lo,sot); ic=mix(ic,min(Bc*1.15+.16,1.),bor(sEl(i-vec2(.0010,-uIg.w*.93),uIg.zw*vec2(.50,.46)),.0022+pe)*.72*(uIf.w>1.?0.:uIf.w));
 if(uIf.z>1.5){ float c=0.; for(int j=0;j<6;j++){ float w=float(j); vec2 p=vec2(sin(w*2.4+1.),cos(w*3.7))*uIg.zw*.72; c=max(c,bor(stl(i-p,.0034+.0026*hsh(vec2(w,1.))),pe)); } ic=mix(ic,vec3(1.),c*.9); } // iride stellata
 if(uIf.w>1.5)ic=mix(ic,min(Bc*1.1+.1,1.),bor(abs(length(i/uIg.zw)-.62)-.07,pe*22.)*.75); // iride ad anello
 ic=mix(ic,mix(A*.24,Bc*.50,sot),smoothstep(-.0062,-.0008,ir)*.86); ic*=mix(1.,.50,smoothstep(-.020,.002,e.y-lid)*.75);
 int tp=int(uPu.x+.5); vec2 h=(i-vec2(0.,.0015))/(uPu.y*mix(1.,uSgu.z,.6)); float ser=pupi(h,tp)*uPu.y; ic=mix(ic,uPc.rgb*mix(vec3(1.),A*1.6+.2,.4*uPc.a),bor(ser,pe)); ic=mix(ic,vec3(1.),rifl(vec2(i.x*dx,i.y),int(uPu.z+.5),pe)*.96);
 vec3 oc=mix(bi,ic,bor(ir,pe)); float K=bor(d,pe)*ap; g=mix(g,oc,K*f); occ=K*f; vero=K*bor(ir,pe)*f;
 // ciglia di sopra (scendono con la palpebra), ciuffetto, ciglia corte di sotto
 float l0=max(lid-e.y,e.y-lid-th*mix(1.,.62,bl)); l0=max(l0,max(uEe.x-e.x,e.x-uEc.w)); if(uEb.w>.5){ float c=max(abs(e.x-.0290-(e.y-lid-th)*.62)-.0036*s01(1.-(e.y-lid-th+.002)/.0135),max(lid+th*.6-e.y,e.y-lid-th-.0115)); l0=min(l0,c); }
 if(uEd.w>.5){ float ti=1.; for(int j=0;j<5;j++){ float a=-.50-.255*float(j); vec2 n=vec2(cos(a),sin(a)),p=vec2(0.,uEc.z)+n*uEc.xy; ti=min(ti,seg(e,p,p+normalize(n+vec2(.35,-.15))*(uEd.w>1.5?.0125:.0078)*(1.-.09*float(j)))-.0010); } g=mix(g,mix(uCl.rgb,pel,.18),bor(ti,pe)*ap*f); }
 float li=bor(l0,pe)*(1.-step(.5,feli)); vec3 nc=mix(uCl.rgb,uCl.rgb*1.35+.02,s01((e.y-lid)/.018)); g=mix(g,nc,li*f); occ*=1.-li;
 float al=abs(e.y-(-.012-e.x*e.x*13.))-(.0030+uEb.y*.12)*(1.-.45*smoothstep(.02,.055,abs(e.x))); al=max(al,abs(e.x)-.0560); g=mix(g,nc,bor(al,pe)*step(.5,feli)*f);
 // sopracciglia
 if(uSc.a>.01){ float bs=(aq.x-.1204),bt=(bs-uSa.x)/(uSa.y-uSa.x),bh=q.y-.995-uCig.z+bs*uCig.y*.55*uCig.x; float t=s01(bt),bc=mix(uSa.z,uSa.w,t)+uSb.x*4.*t*(1.-t),w=mix(uSb.y,uSb.z,t)*smoothstep(-.002,.09,bt+.002)*step(bt,1.02); float br=max(abs(bh-bc)-w,max(uSa.x-bs+(bh-bc)*.35,bs-uSa.y)); if(uSb.w>.5)br=max(br,.0022-abs(bs-(uSb.w>1.5?-.004:.012)+(bh-bc)*.4)); g=mix(g,uSc.rgb*(1.-.22*smoothstep(-.0028,-.0002,br))*(1.+.10*sin((bh-bc)*2600.+bs*300.)*smoothstep(.0012,.0004,px)),bor(br,px)*uSc.a*f); }
 // bocca
 { int t=int(uBa.x+.5); float ape=uVis.z,sor=uVis.w,x0=abs(q.x),w=uBa.y+.004*max(sor-.3,0.); vec2 m=vec2(q.x,q.y-uBa.z); float s=x0/w,cu,gr=mix(.00100,.0018,smoothstep(.70,1.,s)); vec3 lc=uBc.rgb;
 if(t==1){ float ts=sqrt(s*s+.012); cu=-.0035*(1.-ts)-.0046*sin(3.14159*min(ts,1.)); } else if(t==2||t==4)cu=.0125*s*s-.0050; else if(t==3)cu=.0040-.0105*abs(sin(3.14159*min(s,1.)))+.004*s; else if(t==5)cu=0.; else if(t==6){ float z=m.x/w; cu=.0060*z+.0060*pow(max(z,0.),3.); } else if(t==7)cu=-.0095*s*s+.0040; else cu=.0074*pow(s,3.2);
 cu*=1.+.7*max(sor-.3,0.); cu+=.0060*max(sor-.3,0.)*(s*s-.4); cu=mix(cu,.0040-.0095*s*s,s01(-sor*1.2));
 if(uBa.w>.01){ float z=1.-s01(x0/(w*.80)); float a=sEl(vec2(q.x,m.y-cu-.0022),vec2(w*.62,.0062)),b=sEl(vec2(q.x,m.y-cu+.0038),vec2(w*.54,.0074)); a=max(a,-(length(vec2(q.x,m.y-cu-.0098))-.0042)); g=mix(g,uBc.rgb*mix(1.,1.16,step(m.y,cu)),bor(min(a,b),.0010+px)*uBa.w*step(.001,z)*f*(1.-s01(ape*4.))); g=mix(g,min(uBc.rgb+.35,1.),bor(sEl(vec2(q.x+.006,m.y-cu+.0040),vec2(.0070,.0014)),px)*.5*uBa.w*f*(1.-s01(ape*4.))); lc=uBc.rgb*.45; } else { lc=mix(pel*vec3(.62,.34,.28),vec3(.235,.090,.065),smoothstep(.20,.95,s)); g=mix(g,pel*vec3(.985,.72,.64),gau((m.y-cu+.0085)/.0052)*gau(m.x/.022)*.50*(1.-s01(ape*3.))*f); }
 float bo=max(abs(m.y-cu)-gr,x0-w); if(t==3)bo=min(bo,length(vec2(q.x,m.y-.0045))-.0016);
 if(ape>.02){ vec2 b=vec2(m.x,m.y+.006+.012*ape); float ww=min(w*.9,.020+.012*max(sor,0.)+.004*ape); float c=sEl(b,vec2(ww,.004+.020*ape)); c=max(c,b.y-.006-.010*ape+b.x*b.x*5.); vec3 dn=mix(vec3(.42,.11,.13),vec3(.95,.45,.44),bor(sEl(b+vec2(0.,.014*ape+.003),vec2(ww*.70,.011*ape+.002)),.0025)); if(t==4)dn=mix(dn,vec3(.98),bor(rom(b-vec2(ww*.52,.004+.009*ape),vec2(.0046,.0095)),px)); g=mix(g,dn,bor(c,px)*f); bo=mix(bo,min(max(bo,-c),abs(c)-.0014),s01(ape*4.)); }
 else if(t==4)g=mix(g,vec3(.985),bor(max(rom(vec2(q.x-w*.55,m.y-cu+.0005),vec2(.0046,.0100)),m.y-cu),px)*f);
 g=mix(g,lc,bor(bo,px)*.95*f); } }
// ---- stoffe: 1 righe · 2 gessato · 3 quadretti · 4 pois · 5 stelle · 6 candele · 7 blocchi · 8 circuito · 9 mimetica · 10 rombi · 11 onde · 12 pixel · 13 sfumatura · 14 fiamme · 15 galassia
float noi(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1.,0.)),f.x),mix(hsh(i+vec2(0.,1.)),hsh(i+1.),f.x),f.y);}
float lis(float x,float a){float w=fwidth(x)*.75+1e-4;float t=abs(fract(x)-.5);return smoothstep(a*.5+w,a*.5-w,t);}
${STAMPE}
vec3 fantasia(vec3 g,vec3 b,int f,inout float luce){ vec3 p=vec3(abs(vP.x),vP.yz),n=abs(vR); vec2 q; float alto; if(vA>.5){ vec3 A=vec3(.558,-.828,.042),d=p-vec3(.147,.688,-.006); vec3 e=vec3(.829,.559,0.); float s=dot(d,A); q=vec2(abs(dot(vR*vec3(sign(vP.x),1.,1.),e))>n.z?p.z:dot(d,e),.688-s); alto=s01((q.y-.42)/.27); } else { q=n.z>n.x?vP.xy:vP.zy; alto=vP.y>.40?s01((vP.y-.42)/.34):s01((vP.y-.12)/.30); } if(f>15)return fanta2(g,b,f,q,luce); float k=0.,w;
 if(f==1)k=lis(q.y/.052,.5); else if(f==2)k=lis(q.x/.026,.13); else if(f==3){ float a=lis(q.x/.050,.5),c=lis(q.y/.050,.5); k=(a+c)*.5; } 
 else if(f==4){ vec2 c=q/.044; c.x+=.5*mod(floor(c.y),2.); float d=length(fract(c)-.5)-.25; w=fwidth(c.y)+.01; k=smoothstep(w,-w,d); } else if(f==5){ vec2 c=q/.058; c.x+=.5*mod(floor(c.y),2.); float d=stl(fract(c)-.5,.34); w=fwidth(c.y)+.01; k=smoothstep(w,-w,d); }
 else if(f==6){ float cx=floor(q.x/.024),h=noi(vec2(cx*.45,floor(q.y/.13)*3.1)); vec2 c=vec2(q.x-(cx+.5)*.024,mod(q.y,.13)-.030-.070*h); float a=.010+.018*hsh(vec2(cx,2.)),d=cnd(c,a,.0070,0.); w=fwidth(q.y)+.0004; k=smoothstep(w,-w,d); b=hsh(vec2(cx,9.))>.36?b:mix(b*.45,g,.15); }
 else if(f==7){ vec2 c=q/.060,i=floor(c),z=fract(c)-.5; float d=min(abs(qua(z,vec2(.24))-.03)-.045,min(max(abs(z.y)-.035,.29-abs(z.x)),max(abs(z.x)-.035,.29-abs(z.y))+step(hsh(i),.55))); w=fwidth(c.y)+.01; k=smoothstep(w,-w,d); }
 else if(f==8){ vec2 c=q/.042,i=floor(c),z=fract(c)-.5; float a=hsh(i),d=a<.45?abs(z.y)-.05:a<.8?abs(z.x)-.05:min(abs(z.x+z.y)-.06,length(z)-.17); if(a>.93)d=abs(length(z)-.22)-.05; w=fwidth(c.y)+.01; k=smoothstep(w,-w,d); luce=max(luce,k*.55); }
 else if(f==9){ float a=noi(q*21.)+.5*noi(q*47.); k=smoothstep(.80,.84,a); b=mix(b,b*.55,smoothstep(.98,1.02,noi(q*17.+9.)+.5*noi(q*39.))); } else if(f==10){ vec2 c=q/vec2(.056,.078); vec2 z=abs(fract(c)-.5); float d=z.x+z.y-.5; w=fwidth(c.y)+.012; k=smoothstep(w,-w,d+.06); k=max(k*.9,0.); }
 else if(f==11)k=lis((q.y+.010*sin(q.x*70.))/.044,.5); else if(f==12){ vec2 i=floor(q/.017); float a=hsh(i); k=step(.62,a); b=mix(b,min(b+.25,1.),step(.86,a)); } else if(f==13)k=smoothstep(.92,.06,alto); else if(f==14){ float a=noi(vec2(q.x*34.,q.y*9.))*.30+abs(sin(q.x*62.))*.20; k=smoothstep(.02,-.02,alto-.12-a); b=mix(b,min(b*1.2+vec3(.25,.20,.05),1.),smoothstep(.04,-.06,alto-.02-a*.6)); }
 else if(f==15){ float a=noi(q*13.)+.5*noi(q*29.); k=smoothstep(.55,1.15,a)*.85; vec2 c=q/.022,i=floor(c); float s=bor(length(fract(c)-.5-.3*(vec2(hsh(i),hsh(i+5.))-.5))-.05-.09*hsh(i+3.),.03+fwidth(c.y))*step(.55,hsh(i+1.)); g=mix(g,b,k)+s*.8; luce=max(luce,s*.8); return min(g,1.); }
 return mix(g,b,k); }
vec3 arco(float t){return .5+.5*cos(6.2832*(t+vec3(0.,.33,.67)));}
void main(){ if(uSfu>0.&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<uSfu)discard;
 vec3 N=normalize(vN),V=normalize(uCam-vW); float st=floor(vE.x+.5),luce=vE.z/255.,luc=vE.w/255.,ao=vC.a; vec3 a=abs(vR); a*=a;a*=a; a/=a.x+a.y+a.z+1e-4; float k=st==15.?3.2:st==8.?3.4:2.; vec3 g=vC.rgb; float occ=0.,vero=0.,mor=.34,vel=.40; vec4 t=vec4(.5);
 bool cap=st==13.,pel=st==14.; vec3 spe=vec3(0.); int cod=cap||pel?0:int(vB.a+.5),fi=cod&15,fa=(cod>>4)&63,capo=cod>>10;
 if(cap){ // capelli: fili sottili lungo la ciocca e un riflesso che la attraversa
  luce=luc=0.; vec3 Tn=normalize(vR); float fw=max(fwidth(vU.x),1e-5); float x=vU.x+sin(vU.y*2.1+vU.x*3.)*.012;
  float f1=sin(x*95.+sin(x*23.)*2.2),f2=sin(x*211.+sin(x*61.)*1.7+vU.y*1.2),f3=sin(x*37.+sin(x*9.)*3.); float fl=f3*.40*smoothstep(.10,.03,fw)+f1*.34*smoothstep(.040,.012,fw)+f2*.26*smoothstep(.018,.006,fw); g*=1.+fl*.042; mor=.66; vel=.62; g*=mix(vec3(1.),vec3(1.02,.90,.78),(1.-ao)*.9); ao=mix(ao,1.,.22);
  vec3 Ts=normalize(Tn+N*(fl*.10)); vec3 H=normalize(uSole+V); float th=dot(Ts,H),sh=sqrt(max(1.-th*th,0.)); float nl=s01(dot(N,uSole)*1.4+.15); spe=(uSoleC*(pow(sh,26.)*.085+pow(sh,90.)*.05)*nl+uCie*pow(sqrt(max(1.-pow(dot(Ts,normalize(V+vec3(0.,.9,0.))),2.),0.)),22.)*.050)*ao; luce=uCp.x*(.45+.55*uNotte); }
 else if(pel){ mor=.95; vel=.30; g*=mix(vec3(1.),vec3(1.04,.78,.64),(1.-ao)*.95); ao=mix(ao,1.,.55); if(uPe.y>.5){ float l0=0.,m=(1.-smoothstep(.0,.06,vE.y/255.))*step(vP.y,.825); g=mix(g,fantasia(g,uPt.rgb,int(uPe.y+.5),l0),m); luce=max(luce,l0*m); } if(uPe.x>.5&&uPe.x<1.5){ vec2 c=(a.z>a.x?vP.xy:vP.zy)/.030,i=floor(c); float s=bor(length(fract(c)-.5-.4*(vec2(hsh(i),hsh(i+5.))-.5))-.04-.08*hsh(i+3.),.03+fwidth(c.y))*step(.62,hsh(i+1.)); g=mix(g,min(g*.6+.5,1.),s); luce=max(luce,s*.7); } if(vE.y>8.)viso(g,occ,vero,smoothstep(.02,.35,vE.y/255.)); if(uPe.x>1.5)luce=max(luce,.22*(1.-occ)); }
 else { t=texture(uMat,vec3(vP.xy*k,st))*a.z+texture(uMat,vec3(vP.zy*k+.31,st))*a.x+texture(uMat,vec3(vP.xz*k+.57,st))*a.y; if(fa>0){ g=fantasia(g,vB.rgb,fa,luce); if(fa==16||fa==17)N=rilievo(N); } g*=mix(vec3(1.),t.rgb*2.,st==8.?.11:st==10.?.35:.8); if(st==8.||st==15.){mor=.42;vel=.70;} else if(st==10.)vel=.15; luc*=.4+.6*smoothstep(.15,.85,t.a);
  if(fi==1){luc=max(luc,.42);vel=1.1;} else if(fi==2)luc=max(luc,.86); else if(fi==4)luce=max(luce,.85); else if(fi==5){ float n=dot(N,V); vec3 r=arco(n*1.15+vP.y*2.2+vP.x*1.3+.1); g=mix(g,g*.35+r*.75,.62); luc=max(luc,.80); } else if(fi==6){ vec2 c=(a.z>a.x?vP.xy:vP.zy)/.0052,i=floor(c); float h=hsh(i),s=step(.80,h)*bor(length(fract(c)-.5)-.40,.12+fwidth(c.y)*.5)*pow(s01(.5+.5*sin(h*90.+dot(V,vec3(31.,47.,23.)))),5.); g=mix(g,vec3(1.),s*.9); luce=max(luce,s); luc=max(luc,.30); } else if(fi==7)vel=2.3; }
 if(!cap&&!pel)g*=mix(vec3(1.),vec3(1.04,.96,.93),(1.-ao)*.8);
 if(capo>0){ if(capo==1&&vA<.45){ if(uEm.x>.5&&vR.z>.15){ bool cu=uEp.x>.5; stampa(g,luce,cu?vP.xy-vec2(.070,.648):vP.xy-vec2(0.,.588),int(uEm.x+.5),(cu?.036:.080)*uEm.z); } if(uEm.y>.5&&vR.z<-.15)stampa(g,luce,vec2(-vP.x,vP.y-uEp.w),int(uEm.y+.5),(uEp.w<.56?.082:.090)*uEm.z); } if(uEp.y>.5)linee(g,luce,capo==2||vP.y<.385&&vA<.5); }
 if(uEp.z>.5&&(pel||cap)&&vP.y>.80){ if(abs(uEp.z-2.)<.5){ float s=1.-occ; g=mix(g,vec3(.030,.024,.050),s); luc=mix(luc,0.,s); luce=mix(luce,0.,s); mor=mix(mor,.2,s); vel=mix(vel,.12,s); spe*=1.-s; luce=max(luce,occ*.55); } else if(vP.z>.02)g*=1.-.40*s01(max(length(vec2(vP.x/.205,(vP.y-1.010)/(vP.y>1.010?.250:.225)))-.62,0.)/.38)*(1.-occ); }
 g=mix(g,uOgg.rgb,uOgg.a); vec3 alb=lin(clamp(g,0.,1.)); luc=max(luc,occ*.62); vec3 c=illumina(alb,N,V,vW,ao,mor,vel*(1.-occ),luc,0.);
 if(cap){ c+=alb*vec3(1.,.62,.30)*(.09*uSoleC+.24*uCie)*s01(.70-N.y*.7)*ao; vec3 l=c/max(alb,vec3(.03)); float w=s01((l.r-l.b)/max(l.r,.05)*2.4-.1); c=alb*mix(l,vec3(dot(l,vec3(.34,.48,.18))),.52*w)*(1.+.12*w); } // la tinta di una luce calda arriva a metà: il biondo resta biondo anche al tramonto
 c+=spe;
 if(pel){ float nv=s01(dot(N,V)); c+=alb*vec3(1.,.42,.26)*pow(1.-nv,2.6)*.14*(uCie+uSoleC*.3)*ao; c+=alb*vec3(1.,.66,.50)*(.15*uSoleC+.34*uCie)*s01(.66-N.y*.75)*ao; } // sangue sotto la pelle, sui bordi
 if(st==10.||fi==3){ vec3 rf=reflect(-V,N); c=mix(c,alb*mix(uTer*1.1,uCie*2.1+uSoleC*.35*pow(s01(dot(rf,uSole)),6.),smoothstep(-.25,.65,rf.y)),.55); }
 float acc=luce*(.42+.58*uNotte); acc=max(acc,vero*max(.30*uNotte,uPu.w)); c=mix(c,alb*(1.30+.45*uNotte),s01(acc)); c=nebbia(c,vW); o=vec4(gam(tono(c)),max(s01(luce*(.42+.58*uNotte)+vero*max(.18*uNotte,uPu.w*.6))*.9,step(.5,uSpec.x))); }`;

const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ap = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), O = OSSI, C3 = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255], V4 = (c, w) => { const a = C3(c); return new T.Vector4(a[0], a[1], a[2], w); };
/** cursore 0..100 → misura, con 50 = 1 */
const mis = (v, a, b) => v < 50 ? a + (1 - a) * v / 50 : 1 + (b - 1) * (v - 50) / 50;
const c565 = c => ((c >> 19 & 31) << 11 | (c >> 10 & 63) << 5 | c >> 3 & 31) - 32768;
/** taglia e cuce: sceglie i pezzi di un aspetto, li tinge e li fonde in una sola geometria per livello di dettaglio */
const HC = [0, 1.11, -.034], RASO = [.82, .885, .91], DENTRO = ['h', 0, 1.086, -.040, .282, .286, .268], SOPRA = ['k', 1.14, 1.12, 1.16], CIMA = { 7: [0, .092, .020], 8: [0, .034, .010], 1: [0, .012, 0] }; // centro della testa per i cappelli; misura del cappello su una testa rasata; di quanto salgono anello e antenna sopra un ciuffo alto
export class Sarto {
  constructor(pk) { this.pk = pk; const o = pk.dati('ossa'); this.riposo = Array.from({ length: NOSSA }, (_, i) => [o[i * 3], o[i * 3 + 1], o[i * 3 + 2]]); this.padre = o.info.padre; this.cache = new Map(); const d = (a, b) => { const x = this.riposo[a], y = this.riposo[b], v = [y[0] - x[0], y[1] - x[1], y[2] - x[2]], l = Math.hypot(...v); return v.map(q => q / l); }; this.asse = d(7, 8); this.assi = { brS: d(6, 7), avS: this.asse, brD: d(9, 10), avD: d(10, 11) }; }
  info(n) { return this.pk.j[n] || {}; }
  /** quali canali di colore ha davvero un pezzo: 3 4 5 i tre colori, 6 luci, 7 metallo, 9 calze (8, la sfumatura, usa i primi due) */
  canali(n) { const M = this.can ??= new Map(); let c = M.get(n); if (!c) { c = new Set(this.pk.ha(n) ? this.pk.geo(n, 1).userData.slot || [] : []); if (c.has(8)) c.add(3).add(4); M.set(n, c); } return c; }
  /** arrivano i dettagli fini: chi si vede da vicino si ricuce, uno per volta */
  affina(p) { this.pk.affina(p); this.ver = 1; }
  /** [nome, colori dei canali, finitura e fantasia, secondo colore] */
  pezzi(L, l = 0) {
    const o = [], K = this.pk, su = L.cap && L.hat !== 12, iH = L.hat ? this.info('hat' + L.hat) : {}, iT = this.info('top' + L.top), iG = this.info('leg' + L.leg), iN = this.info('glo' + L.glo), iD = this.info('capD' + L.caD);
    const S = (n, s, m) => { if (K.ha(n)) o.push([n, [L.pel, L.caA, L[s + 'A'], L[s + 'B'], L[s + 'C'], L.luc, L.fer, 0, L.cal], (n === 'top' + L.top ? 1024 : n === 'leg' + L.leg ? 2048 : 0) | L[s + 'P'] << 4 | L[s + 'F'], L[s + 'B'], m]); }, N = (n, a = 0xffffff, m) => { if (K.ha(n)) o.push([n, [L.pel, L.caA, a, a, a, L.luc, L.fer, 0, L.cal], 0, 0, m]); };
    const massa = K.ha('capD' + L.caD) && iD.massa !== 0, c = massa ? [1, 1, 1] : RASO, d = iH.dentro, st = [1, .925, .80][l], den = su ? DENTRO : d && ['d', ...d.slice(0, 3).map((v, i) => HC[i] + (v - HC[i]) * c[i]), ...d.slice(3, 6).map((v, i) => v * c[i] * st), d[6] < 0 ? d[6] : HC[1] + (d[6] - HC[1]) * c[1], d[7]];
    N('testa'); if (!iH.orecchie && !su) N('orec' + L.ore); if (L.orn && !iH.orecchie && !su) N('orn' + L.orn, L.orC); if (L.bar) N('bar' + L.bar, L.baC); if (iN.mani === undefined) { N('mani'); N('aperte'); } if (L.glo) S('glo' + L.glo + (iT.braccia && K.ha('glo' + L.glo + 'n') ? 'n' : ''), 'glo'); if (iT.braccia) N('braccia'); if (iT.intero ? iT.gambe : iG.gambe) N('gambe');
    if (massa) N('massa', 0, den); if (su) { S(L.cap === 3 ? 'capO' : 'capS', 'top'); if (L.cap !== 2) N('capF' + L.caF, 0, den); } else { const gon = l === 2 && (L.caD === 0 || L.caD === 9), cor = gon ? den ? [['k', 1.05, 1.04, 1.05], den.map((v, i) => i > 3 && i < 7 ? v * 1.2 : v)] : ['k', 1.05, 1.04, 1.05] : den; N('capF' + L.caF, 0, den); N('capD' + L.caD, 0, cor); if (!L.hat || iH.ciuffi || this.info('capX' + L.caX).basso) N('capX' + L.caX, 0, den || (L.caX === 1 || L.caX === 2) && CIMA[L.caF] && ['a', ...CIMA[L.caF]]); }
    S('top' + L.top, 'top'); if (!su) S('top' + L.top + 'c', 'top'); const mk = 'top' + L.top + 'm'; if (!L.emF || (L.emP || iT.cuore ? 1 : 0) !== (this.info(mk).cuore | 0)) S(mk, 'top'); if (!iT.intero) S('leg' + L.leg, 'leg', iT.sotto && ['s', ...iT.sotto]); S('fee' + L.fee, 'fee'); if (!K.ha('fee' + L.fee)) N('piedi'); if (L.hat) S('hat' + L.hat, 'hat', su ? SOPRA : massa ? undefined : ['k', ...(l === 2 ? RASO.map(v => v * 1.05) : RASO)]); for (const s of ['eye', 'nec', 'bac']) if (L[s]) S(s + L[s], s, s === 'bac' && iT.largo && ['l', iT.largo]); return o;
  }
  /** ritocchi alla forma quando i pezzi si incontrano: capelli dentro al cappello, cappello su una testa rasata, tasche sotto le falde */
  adatta(p, i0, n, m) {
    const s = 1.05 / 32767, [t, ...v] = m, lim = q => Math.max(-32767, Math.min(32767, Math.round(q)));
    for (let i = i0 * 4, e = (i0 + n) * 4; i < e; i += 4) {
      const x = p[i] * s, y = p[i + 1] * s + .8, z = p[i + 2] * s; let k = 1, c = HC;
      if (t === 'a') { p[i] = lim((x + v[0]) / s); p[i + 1] = lim((y + v[1] - .8) / s); p[i + 2] = lim((z + v[2]) / s); continue; }
      if (t === 'l') { p[i] = lim(x * v[0] / s); p[i + 2] = lim((z * v[0] - .012) / s); continue; }
      if (t === 'k') { p[i] = lim(x * v[0] / s); p[i + 1] = lim((HC[1] + (y - HC[1]) * v[1] - .8) / s); p[i + 2] = lim((HC[2] + (z - HC[2]) * v[2]) / s); continue; }
      if (t === 'h') { const r = Math.hypot((x - v[0]) / v[3], (y - v[1]) / v[4], (z - v[2]) / v[5]); if (r <= 1) continue; const u = (y - 1.01) / (y > 1.01 ? .262 : .238), a = Math.hypot(x / (.216 - .034 * cl(u) ** 2), u), w = z < .04 ? 1 : cl((a - .70) / .22); k = 1 + (1 / r - 1) * w * w * (3 - 2 * w); c = v; } // capelli dentro al cappuccio: davanti il ciuffo resta fuori
      else if (t === 'd') { const bo = v[6] + v[7] * (z + .04), w = v[6] < 0 ? 1 : cl((y - bo + .035) / .04); if (w <= 0) continue; const r = Math.hypot((x - v[0]) / v[3], (y - v[1]) / v[4], (z - v[2]) / v[5]); if (r <= 1) continue; k = 1 + (1 / r - 1) * w * w * (3 - 2 * w); c = v; }
      else { const u = (y - v[1]) / v[2]; if (y < v[1] - .07) continue; const j = Math.max(0, Math.min(v.length - 4, Math.floor(u))), f = cl(u - j), R = v[3 + j] + (v[Math.min(v.length - 1, 4 + j)] - v[3 + j]) * f + Math.max(0, v[1] - y) * 1.3, r = Math.hypot(x, (z + .008) / v[0]); if (r <= R) continue; k = R / r; p[i] = lim(x * k / s); p[i + 2] = lim(((z + .008) * k - .008) / s); continue; }
      p[i] = lim((c[0] + (x - c[0]) * k) / s); p[i + 1] = lim((c[1] + (y - c[1]) * k - .8) / s); p[i + 2] = lim((c[2] + (z - c[2]) * k) / s);
    }
  }
  geo(L, l) {
    const pz = this.pezzi(L, l), k = l + (l ? '' : 'v' + (this.ver | 0)) + JSON.stringify([pz, L.caP, L.caQ, L.caS]), h = this.cache.get(k); if (h) { h.userData.usi++; return h; } const G = []; let n = 0, m = 0; for (const z of pz) { const g = this.pk.geo(z[0], l); G.push([g, ...z.slice(1)]); n += g.attributes.position.count; m += g.index.count; }
    const p = new Int16Array(n * 4), no = new Int8Array(n * 4), c = new Uint8Array(n * 4), e = new Uint8Array(n * 4), u = new Int16Array(n * 2), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), ix = n < 65536 ? new Uint16Array(m) : new Uint32Array(m); let a = 0, b = 0; const A0 = C3(L.caA), P0 = C3(L.caP), S0 = C3(L.caS), q0 = L.caQ / 100, cc = [0, 0, 0];
    for (const [g, t, cod, due, mod] of G) {
      const X = g.attributes, q = X.position.count, col = X.color.array, s = g.userData.slot, I = g.index.array, ex = X.extra.array, uv = X.uv.array; p.set(X.position.array, a * 4); if (mod) for (const M of Array.isArray(mod[0]) ? mod : [mod]) this.adatta(p, a, q, M); no.set(X.normal.array, a * 4); e.set(ex, a * 4); si.set(X.skinIndex.array, a * 4); sw.set(X.skinWeight.array, a * 4); c.set(col, a * 4); const B5 = c565(due), fin = cod & 15;
      for (let i = 0; i < q; i++) {
        const z = s ? s[i] : 0, i4 = i * 4, o4 = (a + i) * 4, o2 = (a + i) * 2;
        if (z === 2) { // capelli: rosso = chiaroscuro, verde = quanto è punta, blu = ciocca colorata
          u[o2] = uv[i * 2]; u[o2 + 1] = uv[i * 2 + 1]; const f = col[i4] / 128, pu = q0 ? cl((col[i4 + 1] / 255 - (1 - q0)) / (.12 + .5 * q0)) : 0, st = col[i4 + 2] / 255, sc = cl((1 - f) / .42);
          for (let w = 0; w < 3; w++) { let v = A0[w] + (S0[w] - A0[w]) * st; v += (P0[w] - v) * pu; v = f > 1 ? v + (1 - v) * (f - 1) * .8 : v + (Math.pow(v, 1.6) * .80 - v) * sc; c[o4 + w] = v * 255; } continue; }
        if (z) { if (z === 8) { const f = col[i4] / 128, y = col[i4 + 1] / 255; for (let w = 0; w < 3; w++) { const r = 16 - w * 8, v0 = t[2] >> r & 255, v = v0 + ((t[3] >> r & 255) - v0) * y; c[o4 + w] = Math.min(255, f <= 1 ? v * f : v * f + (255 - v) * (f - 1) * .2); } } else { const x = t[z - 1]; if (x !== undefined) for (let w = 0; w < 3; w++) { const v = x >> 16 - w * 8 & 255, f = col[i4 + w] / 128; c[o4 + w] = Math.min(255, f <= 1 ? v * f : v * f + (255 - v) * (f - 1) * .2); } } }
        if (ex[i4] === 14) { u[o2] = uv[i * 2]; u[o2 + 1] = uv[i * 2 + 1]; } else { u[o2] = B5; u[o2 + 1] = z === 3 || z === 8 ? cod : z === 6 || z === 7 ? 0 : cod & ~1023; if (z === 3 && fin === 3) { e[o4] = 10; e[o4 + 3] = 215; } }
      }
      for (let i = 0; i < I.length; i++) ix[b + i] = I[i] + a; a += q; b += I.length;
    }
    const g = new T.BufferGeometry(), S = (nn, ar, z, w) => g.setAttribute(nn, new T.BufferAttribute(ar, z, w)); S('position', p, 4); S('normal', no, 4, true); S('color', c, 4, true); S('extra', e, 4); S('uv', u, 2); S('skinIndex', si, 4); S('skinWeight', sw, 4, true); g.setIndex(new T.BufferAttribute(ix, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e6); g.userData = { usi: 1, k, tri: m / 3 }; this.cache.set(k, g); return g;
  }
  lascia(g) { if (g && --g.userData.usi <= 0) { this.cache.delete(g.userData.k); g.dispose(); } }
  /** proporzioni del corpo: distanza di ogni osso dal padre e misura di ogni parte */
  misure(L) {
    const R = this.riposo, I = [1, 0, 0, 0, 1, 0, 0, 0, 1], D = (x, y, z) => [x, 0, 0, 0, y, 0, 0, 0, z], lungo = (d, l, w) => { const k = l - w; return [w + k * d[0] * d[0], k * d[0] * d[1], k * d[0] * d[2], k * d[1] * d[0], w + k * d[1] * d[1], k * d[1] * d[2], k * d[2] * d[0], k * d[2] * d[1], w + k * d[2] * d[2]]; }, per = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
    const x = mis(L.cor, .84, 1.22), z = mis(L.cor, .86, 1.25), sp = mis(L.spa, .86, 1.16), te = mis(L.tes, .88, 1.13), br = mis(L.bra, .84, 1.18), bs = mis(L.cor, .86, 1.17), ma = mis(L.man, .78, 1.30), ga = mis(L.gam, .80, 1.28), gs = mis(L.cor, .87, 1.16), pi = mis(L.pie, .80, 1.28), m = Array(NOSSA).fill(I), A = this.assi;
    m[O.bacino] = D(x, 1, z); m[O.busto] = D(x, 1, z); m[O.petto] = D(x * sp, 1, z); m[O.sch] = D(x, 1, z); for (const b of ['testa', 'orS', 'orD', 'co5']) m[O[b]] = D(te, te, te); for (const b of ['brS', 'avS', 'brD', 'avD']) m[O[b]] = lungo(A[b], br, bs); for (const b of ['maS', 'maD', 'co1', 'co2', 'co3', 'co4']) m[O[b]] = D(ma, ma, ma); for (const b of ['gaS', 'giS', 'gaD', 'giD']) m[O[b]] = D(gs, ga, gs); m[O.piS] = m[O.piD] = D(pi, pi, pi);
    const o = R.map((a, i) => { const f = this.padre[i]; if (f < 0) return [...a]; const d = [a[0] - R[f][0], a[1] - R[f][1], a[2] - R[f][2]]; return f === O.testa || f === O.brS || f === O.avS || f === O.brD || f === O.avD || f === O.gaS || f === O.giS || f === O.gaD || f === O.giD ? per(m[f], d) : i === O.brS || i === O.brD ? [d[0] * x * sp, d[1], d[2]] : i === O.gaS || i === O.gaD ? [d[0] * x, d[1], d[2]] : i === O.sch ? [d[0], d[1], d[2] * z] : d; });
    const an = R[O.piS][1], an0 = R[O.gaS][1]; o[0][1] += (an0 - an) * (ga - 1) + an * (pi - 1); return { m, o, alza: (an0 - an) * (ga - 1) + an * (pi - 1) };
  }
}
// Gesti: quali mani si aprono (d destra, s sinistra), ritocchi alla posa e quanto si gira il polso
const GESTI = {
  saluta: { d: 1, agg: [['brD', 0, -.62, -.34], ['avD', 0, 0, .20]] }, gioia: { d: 1, s: 1, agg: [['brS', 0, .25, .10], ['brD', 0, -.25, -.10]] },
  applaude: { d: 1, s: 1, giro: 1.35 }, mostra: { d: 1, s: 1 }, spavento: { d: 1, s: 1 } };
/** rotazione di un angolo attorno a un asse, scritta come la vogliono le ossa (Y·X·Z) */
function attorno(P, b, x, y, z, a) { const c = Math.cos(a), s = Math.sin(a), t = 1 - c, i = b * 9; P[i] = Math.asin(cl(-(t * y * z - s * x), -1, 1)); P[i + 1] = Math.atan2(t * x * z + s * y, t * z * z + c); P[i + 2] = Math.atan2(t * x * y + s * z, t * y * y + c); }
const IRI = [[-.40, .15, 1, 0], [-.45, .70, 0, 1], [-.25, .80, 2, 0], [-.55, .35, 0, 2], [-3, .1, 0, 0]];
export class Persona extends Figura {
  constructor(R, sarta, look, op = {}) { super(R, sarta, look, { ...op, vs: VS, fs: FS }); }
  proprie() { const u = {}; for (const k of ['uEa', 'uEb', 'uEc', 'uEd', 'uEe', 'uIg', 'uIf', 'uPu', 'uCl', 'uOb', 'uSa', 'uSb', 'uSc', 'uBa', 'uBc', 'uGa', 'uNa', 'uSg', 'uSl', 'uPe', 'uCp', 'uPt', 'uBi', 'uPc', 'uEm', 'uEp']) u[k] = { value: new T.Vector4() }; for (const k of ['uIa', 'uIb']) u[k] = { value: [new T.Vector3(), new T.Vector3()] }; for (const k of ['uBb', 'uEmA', 'uEmB', 'uLeA', 'uLeB']) u[k] = { value: new T.Vector3() }; return u; }
  vesti(L) { this.K = this.sarta.misure(L); this.misura = mis(L.alt, .86, 1.16); this.scala = this.misura; this.viso(L); super.vesti(L); }
  /** dai campi dell'aspetto ai numeri dello shader del viso */
  viso(L) {
    const u = this.un, s = (k, ...a) => u[k].value.set(...a), E = OCCHI_F[L.occ] || OCCHI_F[0], S = SOPRA_F[L.sop] || SOPRA_F[0], B = BOCCA_F[L.boc] || BOCCA_F[0], c = v => (v - 50) / 50, ig = mis(L.irG, .72, 1.22);
    s('uEa', E.a[0] + c(L.ocA) * .018, E.a[1], E.a[2], E.a[3]); s('uEb', E.b[0] + c(L.ocI) * .28, E.b[1] * mis(L.cig, .30, 1.55), E.b[2], E.b[3]); s('uEc', ...E.c); s('uEd', .1204 + c(L.ocD) * .016, .995 + c(L.ocH) * .018, mis(L.ocG, .76, 1.22), E.e[2] ? L.cgB : 0); s('uEe', E.e[0], E.e[1], E.e[2], 0); s('uIg', E.i[0], E.i[1], E.i[2] * ig, E.i[3] * ig); s('uIf', ...(IRI[L.iri] || IRI[0])); s('uPu', L.pup, mis(L.puG, .55, 1.45), L.lus, L.ocL / 100);
    u.uIa.value[0].set(...C3(L.iSA)); u.uIa.value[1].set(...C3(L.iDA)); u.uIb.value[0].set(...C3(L.iSB)); u.uIb.value[1].set(...C3(L.iDB)); u.uCl.value.copy(V4(L.cgC, 1)); u.uOb.value.copy(V4(L.omC, L.omb / 100 * .85));
    s('uSa', S.p[0], S.p[1], S.p[2] + c(L.soH) * .014, S.p[3] + c(L.soH) * .014); const sp = mis(L.soS, .45, 1.7); s('uSb', S.q[0], S.q[1] * sp, S.q[2] * sp, S.q[3]); u.uSc.value.copy(V4(L.soC, S.q[1] ? 1 : 0)); s('uBa', L.boc, B.w * mis(L.boL, .62, 1.4), B.y, L.ros / 100); u.uBc.value.copy(V4(L.roC, 1));
    const g = C3(L.guC), p = C3(L.pel); s('uGa', ...g.map((v, i) => v * (.5 + .5 * Math.min(1, p[i] * 1.12))), L.guQ / 100); s('uNa', L.nas, L.len, L.bar === 1 ? 1 : 0, L.gua); u.uSg.value.copy(V4(L.seC, 1)); s('uSl', L.seL, L.seg, 0, 0); s('uPe', L.peF, L.peP, 0, 0); u.uPt.value.copy(V4(L.pe2, 1)); u.uBi.value.copy(V4(L.ocB, 1)); u.uPc.value.copy(V4(L.puC, L.puC === 0x130806 ? 1 : 0)); s('uCp', L.caL / 100, 0, 0, 0); u.uBb.value.set(...C3(L.baC));
    s('uEm', L.emF, L.emD, mis(L.emG, .55, 1.40), L.emL / 100); const iT = this.sarta.info('top' + L.top); s('uEp', L.emP || iT.cuore ? 1 : 0, L.led, L.cap && L.hat !== 12 ? L.cap : 0, L.cap && L.hat !== 12 || !this.sarta.pk.ha('top' + L.top + 'c') ? .578 : .540); for (const [k, q] of [['uEmA', 'emA'], ['uEmB', 'emB'], ['uLeA', 'leA'], ['uLeB', 'leB']]) u[k].value.set(...C3(L[q]));
  }
  passo(dt, st = {}) { this._dt = Math.min(dt, .1); super.passo(dt, st); }
  /** le mani: aperte o a pugno secondo il gesto */
  scrivi() {
    const P = this.posa, dt = this._dt || 0, G = this.emo ? GESTI[this.emo] : null, k = G ? cl(this.emoT * 5) * cl((this.emoD - this.emoT) * 5) : 0, M = this.mani ??= { d: 0, s: 0, giro: 0 };
    M.d = ap(M.d, G?.d && k > .35 ? 1 : 0, 20, dt); M.s = ap(M.s, G?.s && k > .35 ? 1 : 0, 20, dt); M.giro = ap(M.giro, G?.giro || 0, 14, dt); const [dx, dy, dz] = this.sarta.asse;
    for (const [aperta, pugno, q, v] of [[O.co1, O.co3, M.d, -1], [O.co2, O.co4, M.s, 1]]) { P.fill(0, aperta * 9, aperta * 9 + 6); P.fill(0, pugno * 9, pugno * 9 + 6); if (M.giro > .01) attorno(P, aperta, v * dx, dy, dz, M.giro * v); const a = q < .02 ? 0 : q, b = q > .98 ? 0 : 1 - q; for (let j = 6; j < 9; j++) { P[aperta * 9 + j] = a; P[pugno * 9 + j] = b; } }
    if (!G?.agg || k <= 0) return super.scrivi(); for (const [b, x, y, z] of G.agg) { const i = O[b] * 9; P[i] += x * k; P[i + 1] += y * k; P[i + 2] += z * k; } super.scrivi(); for (const [b, x, y, z] of G.agg) { const i = O[b] * 9; P[i] -= x * k; P[i + 1] -= y * k; P[i + 2] -= z * k; }
  }
}
